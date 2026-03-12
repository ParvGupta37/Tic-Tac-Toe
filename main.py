"""
FastAPI Backend for Tic-Tac-Toe Game
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional, List
from game import TicTacToe

app = FastAPI(title="Tic-Tac-Toe with Minimax Visualization")

# CORS middleware for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Game instance
game = TicTacToe()


class MoveRequest(BaseModel):
    position: int


class MoveResponse(BaseModel):
    success: bool
    board: List[str]
    winner: Optional[str]
    game_over: bool
    ai_move: Optional[int] = None
    ai_score: Optional[int] = None
    decision_tree: Optional[List] = None
    all_move_evaluations: Optional[List] = None


@app.get("/")
async def read_root():
    """Serve the main HTML file"""
    return FileResponse("index.html")


@app.get("/style.css")
async def get_css():
    """Serve the CSS file"""
    return FileResponse("style.css")


@app.get("/script.js")
async def get_js():
    """Serve the JavaScript file"""
    return FileResponse("script.js")


@app.get("/api/game-state")
async def get_game_state():
    """Get current game state"""
    return game.get_game_state()


@app.post("/api/new-game")
async def new_game():
    """Start a new game"""
    game.reset()
    return {
        "message": "New game started",
        "board": game.get_board(),
        "current_player": game.current_player
    }


@app.post("/api/make-move", response_model=MoveResponse)
async def make_move(move_request: MoveRequest):
    """
    Make a player move and get AI response
    """
    position = move_request.position
    
    # Validate move
    if position < 0 or position > 8:
        raise HTTPException(status_code=400, detail="Invalid position")
    
    if game.board[position] != ' ':
        raise HTTPException(status_code=400, detail="Position already occupied")
    
    # Make player move
    game.make_move(position, 'X')
    
    # Check if game is over after player move
    winner = game.check_winner()
    if winner:
        return MoveResponse(
            success=True,
            board=game.get_board(),
            winner=winner,
            game_over=True
        )
    
    # Get AI move
    ai_response = game.get_best_move()
    ai_move = ai_response['move']
    
    if ai_move is not None:
        game.make_move(ai_move, 'O')
    
    # Check winner after AI move
    winner = game.check_winner()
    
    # Convert infinity values to None for JSON serialization
    decision_tree = ai_response.get('tree')
    if decision_tree:
        for node in decision_tree:
            if node.get('alpha') == float('-inf'):
                node['alpha'] = None
            if node.get('beta') == float('inf'):
                node['beta'] = None
    
    all_moves = ai_response.get('all_moves')
    if all_moves:
        for move_eval in all_moves:
            if move_eval.get('tree'):
                for node in move_eval['tree']:
                    if node.get('alpha') == float('-inf'):
                        node['alpha'] = None
                    if node.get('beta') == float('inf'):
                        node['beta'] = None
    
    return MoveResponse(
        success=True,
        board=game.get_board(),
        winner=winner,
        game_over=winner is not None,
        ai_move=ai_move,
        ai_score=ai_response.get('score'),
        decision_tree=decision_tree,
        all_move_evaluations=all_moves
    )


@app.post("/api/ai-move")
async def get_ai_move():
    """
    Get the best AI move with full decision tree
    (Useful for demonstration purposes)
    """
    ai_response = game.get_best_move()
    
    return {
        "best_move": ai_response['move'],
        "score": ai_response['score'],
        "decision_tree": ai_response['tree'],
        "all_move_evaluations": ai_response['all_moves']
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
