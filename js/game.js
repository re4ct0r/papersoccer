/**
 * Paper Soccer (Pilkarzyki) Game Logic
 * Ported from Python implementation in PilkarzykiLogic.py and PilkarzykiGame.py
 */

let testCounter = 0;

class Board {
    constructor() {
        // Board dimensions
        this.BOARD_WIDTH = 25;
        this.BOARD_HEIGHT = 31;

        // Initial ball position (center of the board)
        this.ballPosition = [12, 15];
        this.ballPositionPrevious = [12, 15];

        // Goal positions
        this.gateLeft = 9;
        this.gateRight = 15;

        // Initialize the pieces array (25 x 31)
        this.pieces = Array(this.BOARD_WIDTH).fill(null).map(() =>
            Array(this.BOARD_HEIGHT).fill(0)
        );

        // Mark ball position
        this.pieces[this.ballPosition[0]][this.ballPosition[1]] = -1;

        // Set up borders
        // Left and right borders
        for (let y = 0; y < this.BOARD_HEIGHT; y++) {
            this.pieces[0][y] = 1;
            this.pieces[this.BOARD_WIDTH - 1][y] = 1;
        }

        // Top and bottom borders (excluding goal areas)
        for (let x = 0; x < this.BOARD_WIDTH; x++) {
            if (x <= this.gateLeft || x >= this.gateRight) {
                this.pieces[x][0] = 1;
                this.pieces[x][this.BOARD_HEIGHT - 1] = 1;
            }
        }
    }

    /**
     * Get legal moves for the current ball position
     * Returns an array of 8 values (0 or 1) indicating valid moves
     */
    getLegalMoves() {
        const valids = Array(8).fill(0);

        if (this.ballPosition[1] < 0 || this.ballPosition[1] > this.BOARD_HEIGHT - 1) {
            return valids;
        } 

        for (let act = 0; act < 8; act++) {
            let action = act;
            // Skip center (action 4)
            if (action >= 4) {
                action = action + 1;
            }

            // Convert action to direction
            const dx = Math.floor(action / 3) - 1;
            const dy = (action % 3) - 1;

            const nextX = this.ballPosition[0] + dx;
            const nextY = this.ballPosition[1] + dy;

            //Check if move is within top goal
            if (nextY<0) {
                if (
                    (this.ballPosition[0] == this.gateLeft && dx>0) ||
                    (this.ballPosition[0] == this.gateRight && dx<0) ||
                    (this.ballPosition[0] == (this.gateRight+this.gateLeft)/2)
                ){
                    valids[act] = 1;
                }
            } else if (nextY >= this.BOARD_HEIGHT) {
                if (
                    (this.ballPosition[0] == this.gateLeft && dx>0) ||
                    (this.ballPosition[0] == this.gateRight && dx<0) ||
                    (this.ballPosition[0] == (this.gateRight+this.gateLeft)/2)
                ){
                    valids[act] = 1;
                }
            }

            // Check if move is within bounds and target is empty
            if (nextX >= 0 && nextX < this.BOARD_WIDTH &&
                nextY >= 0 && nextY < this.BOARD_HEIGHT &&
                this.pieces[nextX][nextY] === 0) {
                valids[act] = 1;
            }
        }
        return valids;
    }

    getLegalMovesForMCTS() {
        const valids = Array(8).fill(0);

        for (let act = 0; act < 8; act++) {
            let action = act;
            // Skip center (action 4)
            if (action >= 4) {
                action = action + 1;
            }

            // Convert action to direction
            const dx = Math.floor(action / 3) - 1;
            const dy = (action % 3) - 1;

            const nextX = this.ballPosition[0] + dx;
            const nextY = this.ballPosition[1] + dy;

            // Check if move is within bounds and target is empty
            if (nextX >= 0 && nextX < this.BOARD_WIDTH &&
                nextY >= 0 && nextY < this.BOARD_HEIGHT &&
                this.pieces[nextX][nextY] === 0) {
                valids[act] = 1;
            }
        }
        return valids;
    }

    /**
     * Check if there are any legal moves available
     */
    hasLegalMoves() {
        const legalMoves = this.getLegalMoves();
        return legalMoves.reduce((sum, val) => sum + val, 0) > 0;
    }

    hasLegalMovesForMCTS() {
        const legalMoves = this.getLegalMovesForMCTS();
        return legalMoves.reduce((sum, val) => sum + val, 0) > 0;
    }

    /**
     * Execute a move on the board
     * @param {Array} move - [dx, dy] direction
     * @param {number} player - current player (1 or -1)
     * @returns {number} - next player
     */
    executeMove(move, player) {
        this.ballPositionPrevious = this.ballPosition;

        let x = this.ballPosition[0];
        let y = this.ballPosition[1];

        const lastX = x + move[0] * 3;
        const lastY = y + move[1] * 3;

        if (lastY < 0) {
            this.ballPosition = [lastX, lastY];
            return player;
        }

        if (lastY > this.BOARD_HEIGHT-1) {
            this.ballPosition = [lastX, lastY];
            return player;
        }

        // Check if the destination was empty (if so, switch player)
        if (this.pieces[lastX][lastY] === 0) {
            player = -player;
        }

        // Mark the path (3 steps in the direction, plus final position with ball)
        for (let i = 0; i < 4; i++) {
            if (i < 3) {
                this.pieces[x][y] = 1;  // Mark as visited
            } else {
                this.pieces[x][y] = -1;  // Mark ball position
                this.ballPosition = [x, y];
            }

            x = x + move[0];
            y = y + move[1];
        }

        return player;
        //return 1;

        /*
        testCounter++;
        //!!!!!!!!!!!!!!!!!!!!!!!!!! todo change this
        if (testCounter == 12) {
            return -1;
        } else if (testCounter < 12) {
            return 1;
        } else {
            return player;
        }*/
    }

    /**
     * Create a deep copy of the board
     */
    copy() {
        const newBoard = new Board();
        newBoard.ballPosition = [...this.ballPosition];
        newBoard.ballPositionPrevious = [...this.ballPositionPrevious];
        newBoard.gateLeft = this.gateLeft;
        newBoard.gateRight = this.gateRight;
        newBoard.pieces = this.pieces.map(row => [...row]);
        return newBoard;
    }

    /**
     * Convert board to a string representation (for MCTS hashing)
     */
    stringRepresentation() {
        return this.pieces.map(row => row.join('')).join('');
    }
}

class PilkarzykiGame {
    constructor() {
        this.n = 10; // Legacy field, not really used
    }

    /**
     * Get initial board state
     */
    getInitBoard() {
        return new Board();
    }

    /**
     * Get board dimensions
     */
    getBoardSize() {
        return [25, 31];
    }

    /**
     * Get number of possible actions
     */
    getActionSize() {
        return 8;
    }

    /**
     * Get next state after executing an action
     * @param {Board} board - current board state
     * @param {number} player - current player (1 or -1)
     * @param {number} action - action to execute (0-7)
     * @returns {Array} - [newBoard, newPlayer]
     */
    getNextState(board, player, action) {
        // Create a copy of the board
        const b = board.copy();

        // Adjust action (skip center)
        if (action >= 4) {
            action = action + 1;
        }

        // Convert action to move direction
        const dx = Math.floor(action / 3) - 1;
        const dy = (action % 3) - 1;
        const move = [dx, dy];

        // Execute move
        const newPlayer = b.executeMove(move, player);

        return [b, newPlayer];
    }

    /**
     * Get valid moves for the current board and player
     */
    getValidMoves(board, player) {
        return board.getLegalMoves();
    }

    getValidMovesForMCTS(board, player) {
        return board.getLegalMovesForMCTS();
    }

    /**
     * Check if game has ended
     * @param {Board} board - current board state
     * @param {number} player - current player
     * @returns {number} - 0 if not ended, 1 if player won, -1 if player lost
     */
    getGameEnded(board, player) {
        const bp = board.ballPosition;

        // Check if player scored (ball in top goal)
        if (bp[1] === -3 &&
            bp[0] >= board.gateLeft &&
            bp[0] <= board.gateRight) {
            return player;
        }

        // Check if player scored (ball in bottom goal)
        if (
            bp[1] === board.BOARD_HEIGHT - 1 + 3 &&
            bp[0] >= board.gateLeft &&
            bp[0] <= board.gateRight) {
            return -player;
        }

        // Check if no legal moves (player loses)
        if (!board.hasLegalMoves()) {
            return -1;
        }

        return 0;  // Game continues
    }

    /**
     * Check if game has ended
     * @param {Board} board - current board state
     * @param {number} player - current player
     * @returns {number} - 0 if not ended, 1 if player won, -1 if player lost
     */
    getGameEndedForMCTS(board, player) {
        const bp = board.ballPosition;

        // Check if player scored (ball in top goal)
        if (player == 1 &&
            bp[1] === 0 &&
            bp[0] >= board.gateLeft &&
            bp[0] <= board.gateRight) {
            return player;
        }

        // Check if player scored (ball in bottom goal)
        if (player == -1 &&
            bp[1] === board.BOARD_HEIGHT - 1 &&
            bp[0] >= board.gateLeft &&
            bp[0] <= board.gateRight) {
            return -player;
        }

        // Check if no legal moves (player loses)
        if (!board.hasLegalMovesForMCTS()) {
            return -1;
        }

        return 0;  // Game continues
    }

    /**
     * Get canonical form of the board for the given player
     * For player 1, return as is
     * For player -1, rotate 180 degrees
     */
    getCanonicalForm(board, player) {
        const b = new Board();

        if (player === 1) {
            // For player 1, return copy as is
            b.pieces = board.pieces.map(row => [...row]);
            b.ballPosition = [...board.ballPosition];
            b.gateLeft = board.gateLeft;
            b.gateRight = board.gateRight;
            return b;
        } else {
            // For player -1, rotate 180 degrees
            // Reverse both dimensions
            b.pieces = [];
            for (let x = board.BOARD_WIDTH - 1; x >= 0; x--) {
                const newCol = [];
                for (let y = board.BOARD_HEIGHT - 1; y >= 0; y--) {
                    newCol.push(board.pieces[x][y]);
                }
                b.pieces.push(newCol);
            }

            // Adjust ball position
            const xMiddle = Math.floor((board.BOARD_WIDTH - 1) / 2);
            const yMiddle = Math.floor((board.BOARD_HEIGHT - 1) / 2);
            b.ballPosition = [
                12 - (board.ballPosition[0] - xMiddle),
                15 - (board.ballPosition[1] - yMiddle)
            ];

            b.gateLeft = board.gateLeft;
            b.gateRight = board.gateRight;

            return b;
        }
    }

    /**
     * Convert board to string representation
     */
    stringRepresentation(board) {
        return board.stringRepresentation();
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Board, PilkarzykiGame };
}
