"""
Tic-Tac-Toe Game Logic with Minimax Algorithm
"""
from typing import List, Optional, Dict, Any, Tuple
from copy import deepcopy


class TicTacToe:
    """Tic-Tac-Toe game with minimax AI"""
    
    def __init__(self):
        self.board = [' ' for _ in range(9)]
        self.current_player = 'X'  # X is human, O is AI
        self.decision_tree = []
        
    def reset(self):
        """Reset the game board"""
        self.board = [' ' for _ in range(9)]
        self.current_player = 'X'
        self.decision_tree = []
        
    def get_board(self) -> List[str]:
        """Get current board state"""
        return self.board.copy()
    
    def make_move(self, position: int, player: str) -> bool:
        """Make a move on the board"""
        if 0 <= position < 9 and self.board[position] == ' ':
            self.board[position] = player
            return True
        return False
    
    def get_available_moves(self, board: List[str] = None) -> List[int]:
        """Get list of available positions"""
        if board is None:
            board = self.board
        return [i for i in range(9) if board[i] == ' ']
    
    def check_winner(self, board: List[str] = None) -> Optional[str]:
        """Check if there's a winner. Returns 'X', 'O', 'Draw', or None"""
        if board is None:
            board = self.board
            
        # Winning combinations
        winning_combos = [
            [0, 1, 2], [3, 4, 5], [6, 7, 8],  # Rows
            [0, 3, 6], [1, 4, 7], [2, 5, 8],  # Columns
            [0, 4, 8], [2, 4, 6]              # Diagonals
        ]
        
        for combo in winning_combos:
            if board[combo[0]] == board[combo[1]] == board[combo[2]] != ' ':
                return board[combo[0]]
        
        # Check for draw
        if ' ' not in board:
            return 'Draw'
            
        return None
    
    def evaluate_board(self, board: List[str]) -> int:
        """Evaluate board state. Returns 10 for O win, -10 for X win, 0 for draw/ongoing"""
        winner = self.check_winner(board)
        if winner == 'O':
            return 10
        elif winner == 'X':
            return -10
        else:
            return 0
    
    def minimax(
        self, 
        board: List[str], 
        depth: int, 
        is_maximizing: bool, 
        alpha: float = float('-inf'), 
        beta: float = float('inf'),
        parent_id: Optional[int] = None,
        move: Optional[int] = None
    ) -> Tuple[int, List[Dict[str, Any]]]:
        """
        Minimax algorithm with alpha-beta pruning and tree tracking
        Returns: (score, decision_tree)
        """
        tree_nodes = []
        node_id = len(self.decision_tree) + len(tree_nodes)
        
        # Create current node
        current_node = {
            'id': node_id,
            'board': board.copy(),
            'depth': depth,
            'is_maximizing': is_maximizing,
            'move': move,
            'parent_id': parent_id,
            'children': [],
            'alpha': alpha,
            'beta': beta,
            'pruned': False
        }
        
        # Check terminal state
        winner = self.check_winner(board)
        if winner is not None or depth == 0:
            score = self.evaluate_board(board)
            # Adjust score by depth to prefer faster wins
            if score > 0:
                score -= depth
            elif score < 0:
                score += depth
            current_node['score'] = score
            current_node['is_terminal'] = True
            tree_nodes.append(current_node)
            return score, tree_nodes
        
        current_node['is_terminal'] = False
        available_moves = self.get_available_moves(board)
        
        if is_maximizing:
            max_eval = float('-inf')
            for move_pos in available_moves:
                # Make move
                new_board = board.copy()
                new_board[move_pos] = 'O'
                
                # Recursive call
                eval_score, child_tree = self.minimax(
                    new_board, depth - 1, False, alpha, beta, node_id, move_pos
                )
                tree_nodes.extend(child_tree)
                
                max_eval = max(max_eval, eval_score)
                alpha = max(alpha, eval_score)
                
                # Add child reference
                child_id = node_id + len(tree_nodes)
                current_node['children'].append(child_id - len(child_tree))
                
                # Alpha-beta pruning
                if beta <= alpha:
                    current_node['pruned'] = True
                    break
                    
            current_node['score'] = max_eval
        else:
            min_eval = float('inf')
            for move_pos in available_moves:
                # Make move
                new_board = board.copy()
                new_board[move_pos] = 'X'
                
                # Recursive call
                eval_score, child_tree = self.minimax(
                    new_board, depth - 1, True, alpha, beta, node_id, move_pos
                )
                tree_nodes.extend(child_tree)
                
                min_eval = min(min_eval, eval_score)
                beta = min(beta, eval_score)
                
                # Add child reference
                child_id = node_id + len(tree_nodes)
                current_node['children'].append(child_id - len(child_tree))
                
                # Alpha-beta pruning
                if beta <= alpha:
                    current_node['pruned'] = True
                    break
                    
            current_node['score'] = min_eval
        
        tree_nodes.insert(0, current_node)
        return current_node['score'], tree_nodes
    
    def get_best_move(self) -> Dict[str, Any]:
        """Get the best move for AI using minimax algorithm"""
        available_moves = self.get_available_moves()
        
        if not available_moves:
            return {'move': None, 'tree': []}
        
        best_move = None
        best_score = float('-inf')
        self.decision_tree = []
        move_evaluations = []
        
        # Evaluate each possible move
        for move_pos in available_moves:
            new_board = self.board.copy()
            new_board[move_pos] = 'O'
            
            # Get minimax score and tree for this move
            score, tree = self.minimax(new_board, 9, False, parent_id=None, move=move_pos)
            
            move_evaluations.append({
                'move': move_pos,
                'score': score,
                'tree': tree
            })
            
            if score > best_score:
                best_score = score
                best_move = move_pos
                self.decision_tree = tree
        
        return {
            'move': best_move,
            'score': best_score,
            'tree': self.decision_tree,
            'all_moves': move_evaluations
        }
    
    def get_game_state(self) -> Dict[str, Any]:
        """Get complete game state"""
        winner = self.check_winner()
        return {
            'board': self.get_board(),
            'current_player': self.current_player,
            'winner': winner,
            'game_over': winner is not None,
            'available_moves': self.get_available_moves()
        }
