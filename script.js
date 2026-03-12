// Tic-Tac-Toe Game with Minimax Visualization
const API_URL = 'http://localhost:8000/api';

// Game state
let gameBoard = Array(9).fill(' ');
let gameOver = false;
let currentDecisionTree = null;
let currentMoveEvaluations = null;
let animationStep = 0;
let animationInterval = null;
let animationSpeed = 800;

// DOM elements
const cells = document.querySelectorAll('.cell');
const gameStatus = document.getElementById('game-status');
const aiScore = document.getElementById('ai-score');
const newGameBtn = document.getElementById('new-game-btn');
const showTreeBtn = document.getElementById('show-tree-btn');
const canvas = document.getElementById('tree-canvas');
const ctx = canvas.getContext('2d');

// Animation controls
const playPauseBtn = document.getElementById('play-pause');
const stepForwardBtn = document.getElementById('step-forward');
const stepBackwardBtn = document.getElementById('step-backward');
const speedSlider = document.getElementById('animation-speed');
const speedValue = document.getElementById('speed-value');

// Node info elements
const nodeDepth = document.getElementById('node-depth');
const nodePlayer = document.getElementById('node-player');
const nodeScore = document.getElementById('node-score');
const nodeAlpha = document.getElementById('node-alpha');
const nodeBeta = document.getElementById('node-beta');
const moveScoresContainer = document.getElementById('move-scores');

// Initialize
initGame();

// Event Listeners
cells.forEach(cell => {
    cell.addEventListener('click', handleCellClick);
});

newGameBtn.addEventListener('click', startNewGame);
showTreeBtn.addEventListener('click', showFullTree);
playPauseBtn.addEventListener('click', toggleAnimation);
stepForwardBtn.addEventListener('click', () => stepAnimation(1));
stepBackwardBtn.addEventListener('click', () => stepAnimation(-1));
speedSlider.addEventListener('input', updateAnimationSpeed);

function initGame() {
    renderBoard();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
}

function resizeCanvas() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth - 40;
    canvas.height = 400;
    if (currentDecisionTree) {
        drawTree(currentDecisionTree);
    }
}

async function handleCellClick(e) {
    if (gameOver) return;

    const index = parseInt(e.target.dataset.index);
    if (gameBoard[index] !== ' ') {
        gameStatus.textContent = 'Cell already taken!';
        setTimeout(() => {
            gameStatus.textContent = 'Your turn (X)';
        }, 1000);
        return;
    }

    // Disable board during AI thinking
    gameOver = true;
    gameStatus.textContent = 'AI is thinking...';

    try {
        const response = await fetch(`${API_URL}/make-move`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ position: index })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || 'Move failed');
        }

        const data = await response.json();
        console.log('Move response:', data);

        gameBoard = data.board;
        renderBoard();

        if (data.decision_tree && data.decision_tree.length > 0) {
            console.log('Decision tree received:', data.decision_tree.length, 'nodes');
            currentDecisionTree = data.decision_tree;
            currentMoveEvaluations = data.all_move_evaluations;
            displayMoveEvaluations(data.all_move_evaluations);
            animationStep = 0;
            drawTree(currentDecisionTree); // Draw immediately
            startAnimation();
        } else {
            console.log('No decision tree in response');
        }

        if (data.ai_score !== null && data.ai_score !== undefined) {
            aiScore.textContent = data.ai_score;
        }

        if (data.game_over) {
            handleGameOver(data.winner);
        } else {
            gameOver = false;
            gameStatus.textContent = 'Your turn (X)';
        }
    } catch (error) {
        console.error('Error making move:', error);
        gameStatus.textContent = 'Error! ' + error.message;
        gameOver = false;
    }
}

function renderBoard() {
    cells.forEach((cell, index) => {
        const value = gameBoard[index];
        cell.textContent = value === ' ' ? '' : value;
        cell.className = 'cell';

        if (value !== ' ') {
            cell.classList.add('taken');
            cell.classList.add(value.toLowerCase());
        }
    });
}

function handleGameOver(winner) {
    gameOver = true;

    if (winner === 'Draw') {
        gameStatus.textContent = "It's a draw!";
    } else if (winner === 'X') {
        gameStatus.textContent = 'You win! 🎉';
        highlightWinner();
    } else {
        gameStatus.textContent = 'AI wins!';
        highlightWinner();
    }
}

function highlightWinner() {
    const winningCombos = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];

    for (const combo of winningCombos) {
        if (gameBoard[combo[0]] !== ' ' &&
            gameBoard[combo[0]] === gameBoard[combo[1]] &&
            gameBoard[combo[1]] === gameBoard[combo[2]]) {
            combo.forEach(index => {
                cells[index].classList.add('winner');
            });
            break;
        }
    }
}

async function startNewGame() {
    try {
        const response = await fetch(`${API_URL}/new-game`, {
            method: 'POST'
        });

        const data = await response.json();
        gameBoard = data.board;
        gameOver = false;
        currentDecisionTree = null;
        currentMoveEvaluations = null;
        animationStep = 0;

        renderBoard();
        clearVisualization();
        gameStatus.textContent = 'Your turn (X)';
        aiScore.textContent = '-';

        if (animationInterval) {
            clearInterval(animationInterval);
            animationInterval = null;
            playPauseBtn.textContent = '▶';
        }
    } catch (error) {
        console.error('Error starting new game:', error);
    }
}

async function showFullTree() {
    if (!currentDecisionTree) {
        alert('Make a move first to see the decision tree!');
        return;
    }

    console.log('Showing full tree with', currentDecisionTree.length, 'nodes');
    drawTree(currentDecisionTree);
    animationStep = 0;
    startAnimation();
}

function displayMoveEvaluations(evaluations) {
    if (!evaluations) return;

    moveScoresContainer.innerHTML = '';

    // Create a 3x3 grid matching the board
    for (let i = 0; i < 9; i++) {
        const moveEval = evaluations.find(e => e.move === i);
        const div = document.createElement('div');
        div.className = 'move-score-item';

        if (moveEval) {
            div.innerHTML = `
                <span class="position">Pos ${i}</span>
                <span class="score">${moveEval.score}</span>
            `;

            // Highlight best move
            const bestScore = Math.max(...evaluations.map(e => e.score));
            if (moveEval.score === bestScore) {
                div.classList.add('best');
            }
        } else {
            div.innerHTML = `
                <span class="position">Pos ${i}</span>
                <span class="score">-</span>
            `;
            div.style.opacity = '0.3';
        }

        moveScoresContainer.appendChild(div);
    }
}

function clearVisualization() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    moveScoresContainer.innerHTML = '';
    nodeDepth.textContent = '-';
    nodePlayer.textContent = '-';
    nodeScore.textContent = '-';
    nodeAlpha.textContent = '-';
    nodeBeta.textContent = '-';
}

function startAnimation() {
    if (animationInterval) {
        clearInterval(animationInterval);
    }

    animationStep = 0;
    playPauseBtn.textContent = '⏸';

    animationInterval = setInterval(() => {
        if (!currentDecisionTree || animationStep >= currentDecisionTree.length) {
            clearInterval(animationInterval);
            animationInterval = null;
            playPauseBtn.textContent = '▶';
            return;
        }

        visualizeStep(animationStep);
        animationStep++;
    }, animationSpeed);
}

function toggleAnimation() {
    if (animationInterval) {
        clearInterval(animationInterval);
        animationInterval = null;
        playPauseBtn.textContent = '▶';
    } else {
        if (!currentDecisionTree) {
            alert('Make a move first!');
            return;
        }
        startAnimation();
    }
}

function stepAnimation(direction) {
    if (!currentDecisionTree) {
        alert('Make a move first!');
        return;
    }

    if (animationInterval) {
        clearInterval(animationInterval);
        animationInterval = null;
        playPauseBtn.textContent = '▶';
    }

    animationStep = Math.max(0, Math.min(currentDecisionTree.length - 1, animationStep + direction));
    visualizeStep(animationStep);
}

function updateAnimationSpeed() {
    animationSpeed = parseInt(speedSlider.value);
    speedValue.textContent = (animationSpeed / 1000).toFixed(1) + 's';

    if (animationInterval) {
        clearInterval(animationInterval);
        startAnimation();
    }
}

function visualizeStep(step) {
    if (!currentDecisionTree || step >= currentDecisionTree.length) return;

    const node = currentDecisionTree[step];

    // Update node info
    nodeDepth.textContent = node.depth;
    nodePlayer.textContent = node.is_maximizing ? 'AI (O)' : 'Player (X)';
    nodeScore.textContent = node.score !== undefined ? node.score : 'Calculating...';
    nodeAlpha.textContent = node.alpha === null || node.alpha === undefined ? '-∞' : node.alpha;
    nodeBeta.textContent = node.beta === null || node.beta === undefined ? '∞' : node.beta;

    // Draw tree up to current step
    drawTree(currentDecisionTree.slice(0, step + 1));
}

function drawTree(treeData) {
    if (!treeData || treeData.length === 0) {
        console.log('No tree data to draw');
        return;
    }

    console.log('Drawing tree with', treeData.length, 'nodes');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Simplified tree layout - just show first few levels
    const maxNodesToShow = Math.min(treeData.length, 50); // Limit for performance
    const nodesToDraw = treeData.slice(0, maxNodesToShow);

    const nodeRadius = 20;
    const levelHeight = 70;
    const minHorizontalSpacing = 50;

    // Group nodes by depth
    const levels = {};
    nodesToDraw.forEach(node => {
        if (!levels[node.depth]) {
            levels[node.depth] = [];
        }
        levels[node.depth].push(node);
    });

    const positions = {};

    // Calculate positions for each level
    Object.keys(levels).sort((a, b) => Number(a) - Number(b)).forEach(depth => {
        const nodesAtLevel = levels[depth];
        const levelWidth = nodesAtLevel.length * minHorizontalSpacing;
        const startX = Math.max(nodeRadius, (canvas.width - levelWidth) / 2);

        nodesAtLevel.forEach((node, index) => {
            positions[node.id] = {
                x: startX + index * minHorizontalSpacing + minHorizontalSpacing / 2,
                y: 40 + parseInt(depth) * levelHeight
            };
        });
    });

    // Draw connections first
    nodesToDraw.forEach(node => {
        if (node.parent_id !== null && node.parent_id !== undefined && positions[node.parent_id] && positions[node.id]) {
            const start = positions[node.parent_id];
            const end = positions[node.id];

            ctx.beginPath();
            ctx.moveTo(start.x, start.y + nodeRadius);
            ctx.lineTo(end.x, end.y - nodeRadius);
            ctx.strokeStyle = node.pruned ? '#9E9E9E' : '#666';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    });

    // Draw nodes
    nodesToDraw.forEach(node => {
        const pos = positions[node.id];
        if (!pos) return;

        // Node circle
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeRadius, 0, 2 * Math.PI);

        if (node.pruned) {
            ctx.fillStyle = '#9E9E9E';
        } else if (node.is_maximizing) {
            ctx.fillStyle = '#4CAF50';
        } else {
            ctx.fillStyle = '#FF5722';
        }

        ctx.fill();
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Score text
        ctx.fillStyle = 'white';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const scoreText = node.score !== undefined ? node.score.toString() : '?';
        ctx.fillText(scoreText, pos.x, pos.y);

        // Move label above node
        if (node.move !== null && node.move !== undefined) {
            ctx.fillStyle = '#333';
            ctx.font = '10px Arial';
            ctx.fillText(`M${node.move}`, pos.x, pos.y - nodeRadius - 8);
        }
    });

    // Highlight current node (last in array)
    const currentNode = nodesToDraw[nodesToDraw.length - 1];
    if (currentNode && positions[currentNode.id]) {
        const pos = positions[currentNode.id];
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeRadius + 4, 0, 2 * Math.PI);
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3;
        ctx.stroke();
    }

    console.log('Tree drawn successfully');
}

// Initialize speed display
speedValue.textContent = (animationSpeed / 1000).toFixed(1) + 's';
