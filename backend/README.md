## Dev notes:

- The `app/test/submission_template/solution.py` file is a template for users to implement their solution. It contains placeholder functions for preprocessing, model loading, and prediction.

- We will be executing the contestant's code inside a sandboxed environment with no internet access.

- The contestant can add any requirements they need inside the `requirements.txt` file. We will install these requirements in the sandboxed environment before executing their code. (We need a strategy to optimize this...)

- This is the best sweet spot between security and flexibility.

