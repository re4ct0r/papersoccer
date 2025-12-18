/**
 * Monte Carlo Tree Search (MCTS) Implementation
 * Ported from Python implementation in MCTS.py
 */

const EPS = 1e-8;

class MCTS {
    /**
     * @param {PilkarzykiGame} game - game instance
     * @param {NeuralNetwork} nnet - neural network wrapper
     * @param {Object} args - MCTS parameters
     */
    constructor(game, nnet, args) {
        this.game = game;
        this.nnet = nnet;
        this.args = args;

        // MCTS data structures
        this.Qsa = {};  // Q values for state-action pairs
        this.Nsa = {};  // Visit counts for state-action pairs
        this.Ns = {};   // Visit counts for states
        this.Ps = {};   // Initial policy (from neural network)
        this.Es = {};   // Game ended status for states
        this.Vs = {};   // Valid moves for states
    }

    /**
     * Get action probabilities for the given board state
     * @param {Board} canonicalBoard - board in canonical form
     * @param {number} temp - temperature parameter (0 = greedy, 1 = stochastic)
     * @returns {Array} - probability distribution over actions
     */
    async getActionProb(canonicalBoard, temp = 1) {
        // Perform MCTS simulations
        for (let i = 0; i < this.args.numMCTSSims; i++) {
            await this.search(canonicalBoard);
        }

        const s = this.game.stringRepresentation(canonicalBoard);
        const counts = [];

        // Get visit counts for each action
        for (let a = 0; a < this.game.getActionSize(); a++) {
            const key = `${s},${a}`;
            counts.push(this.Nsa[key] || 0);
        }

        if (temp === 0) {
            // Greedy: choose action with most visits
            const maxCount = Math.max(...counts);
            const bestActions = [];
            for (let i = 0; i < counts.length; i++) {
                if (counts[i] === maxCount) {
                    bestActions.push(i);
                }
            }

            // Pick randomly among best actions
            const bestA = bestActions[Math.floor(Math.random() * bestActions.length)];
            const probs = Array(counts.length).fill(0);
            probs[bestA] = 1;
            return probs;
        }

        // Stochastic: return probabilities proportional to visit counts^(1/temp)
        const countsWithTemp = counts.map(x => Math.pow(x, 1.0 / temp));
        const countsSum = countsWithTemp.reduce((sum, val) => sum + val, 0);
        const probs = countsWithTemp.map(x => x / countsSum);

        return probs;
    }

    /**
     * Perform one iteration of MCTS
     * @param {Board} canonicalBoard - board in canonical form
     * @returns {number} - value of the current state
     */
    async search(canonicalBoard) {
        const s = this.game.stringRepresentation(canonicalBoard);

        // Check if game ended
        if (!(s in this.Es)) {
            this.Es[s] = this.game.getGameEndedForMCTS(canonicalBoard, 1);
        }
        if (this.Es[s] !== 0) {
            // Terminal node
            return this.Es[s];
        }

        // Check if this is a leaf node
        if (!(s in this.Ps)) {
            // Leaf node - get neural network prediction
            const [policy, value] = await this.nnet.predict(canonicalBoard);

            const valids = this.game.getValidMovesForMCTS(canonicalBoard, 1);

            // Mask invalid moves
            const maskedPolicy = policy.map((p, i) => p * valids[i]);
            let sumMaskedPolicy = maskedPolicy.reduce((sum, val) => sum + val, 0);

            if (sumMaskedPolicy > 0) {
                // Renormalize
                this.Ps[s] = maskedPolicy.map(p => p / sumMaskedPolicy);
            } else {
                // All valid moves were masked - make all valid moves equally probable
                console.error("All valid moves were masked, doing a workaround.");
                const equalProb = maskedPolicy.map((p, i) => valids[i]);
                const sumEqualProb = equalProb.reduce((sum, val) => sum + val, 0);
                this.Ps[s] = equalProb.map(p => p / sumEqualProb);
            }

            this.Vs[s] = valids;
            this.Ns[s] = 0;
            return value;
        }

        // Interior node - select action with highest UCB
        const valids = this.Vs[s];
        let curBest = -Infinity;
        let bestAct = -1;

        for (let a = 0; a < this.game.getActionSize(); a++) {
            if (valids[a]) {
                const key = `${s},${a}`;
                let u;

                if (key in this.Qsa) {
                    u = this.Qsa[key] + this.args.cpuct * this.Ps[s][a] *
                        Math.sqrt(this.Ns[s]) / (1 + this.Nsa[key]);
                } else {
                    u = this.args.cpuct * this.Ps[s][a] * Math.sqrt(this.Ns[s] + EPS);
                }

                if (u > curBest) {
                    curBest = u;
                    bestAct = a;
                }
            }
        }

        const a = bestAct;

        // Execute action and recurse
        const [nextS, nextPlayer] = this.game.getNextState(canonicalBoard, 1, a);
        const nextCanonicalS = this.game.getCanonicalForm(nextS, nextPlayer);

        const v = (await this.search(nextCanonicalS)) * nextPlayer;

        // Update Q values and visit counts
        const key = `${s},${a}`;
        if (key in this.Qsa) {
            this.Qsa[key] = (this.Nsa[key] * this.Qsa[key] + v) / (this.Nsa[key] + 1);
            this.Nsa[key] += 1;
        } else {
            this.Qsa[key] = v;
            this.Nsa[key] = 1;
        }

        this.Ns[s] += 1;
        return v;
    }

    /**
     * Reset the MCTS tree (clear all stored data)
     */
    reset() {
        this.Qsa = {};
        this.Nsa = {};
        this.Ns = {};
        this.Ps = {};
        this.Es = {};
        this.Vs = {};
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MCTS };
}
