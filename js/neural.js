/**
 * Neural Network Wrapper using ONNX Runtime Web
 * Handles model loading and inference in the browser
 */

class NeuralNetwork {
    constructor() {
        this.session = null;
        this.isLoaded = false;
    }

    /**
     * Load the ONNX model
     * @param {string} modelPath - path to the ONNX model file
     */
    async loadModel(modelPath) {
        try {
            console.log('Loading ONNX model...');

            // Create inference session
            this.session = await ort.InferenceSession.create(modelPath, {
                executionProviders: ['wasm'],
                graphOptimizationLevel: 'all'
            });

            this.isLoaded = true;
            console.log('Model loaded successfully!');
            console.log('Input names:', this.session.inputNames);
            console.log('Output names:', this.session.outputNames);

            return true;
        } catch (error) {
            console.error('Error loading model:', error);
            throw error;
        }
    }

    /**
     * Run inference on a board state
     * @param {Board} board - the game board
     * @returns {Array} - [policy, value] where policy is array of 8 probabilities and value is a scalar
     */
    async predict(board) {
        if (!this.isLoaded) {
            throw new Error('Model not loaded. Call loadModel() first.');
        }

        try {
            // Extract pieces array from board
            const pieces = board.pieces;

            // Convert to Float32Array (ONNX expects float32)
            const boardWidth = 25;
            const boardHeight = 31;
            const inputData = new Float32Array(boardWidth * boardHeight);

            // Flatten the board array
            let idx = 0;
            for (let x = 0; x < boardWidth; x++) {
                for (let y = 0; y < boardHeight; y++) {
                    inputData[idx++] = pieces[x][y];
                }
            }

            // Create tensor with shape [1, 25, 31] (batch_size=1, width, height)
            const tensor = new ort.Tensor('float32', inputData, [1, boardWidth, boardHeight]);

            // Run inference
            const feeds = { input: tensor };
            const results = await this.session.run(feeds);

            // Extract outputs
            const policyOutput = results.policy;  // Log probabilities
            const valueOutput = results.value;

            // Convert log probabilities to probabilities
            // In PyTorch: F.log_softmax is used, so we need to exp() it
            const policyLogProbs = Array.from(policyOutput.data);
            const policyProbs = policyLogProbs.map(x => Math.exp(x));

            // Normalize (should already be normalized, but just in case)
            const sumProbs = policyProbs.reduce((sum, val) => sum + val, 0);
            const normalizedPolicy = policyProbs.map(p => p / sumProbs);

            const value = valueOutput.data[0];

            return [normalizedPolicy, value];
        } catch (error) {
            console.error('Error during prediction:', error);
            throw error;
        }
    }

    /**
     * Check if model is loaded
     */
    isModelLoaded() {
        return this.isLoaded;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NeuralNetwork };
}
