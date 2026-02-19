import {
  H2,
  H3,
  DocsProse,
  DocsDivider,
} from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { CodeBlock, InlineCode } from "@/components/docs/blocks/code-block";
import { FileTree } from "@/components/docs/blocks/file-tree";

const SOLUTION_TEMPLATE = `# Import your libraries here

def preprocess(df):
    # Preprocess the raw input DataFrame.
    # Receives the test data WITHOUT the label column.
    return df

def load_model():
    # Load and return your trained model from disk.
    # Example: return joblib.load('model.pkl')
    model = None
    return model

def predict(df, model):
    # Generate predictions on the preprocessed DataFrame.
    # This is the only function that is timed.
    predictions = None
    return predictions`;

const PACKAGES = [
  { name: "numpy", version: "1.26.4" },
  { name: "scipy", version: "1.11.4" },
  { name: "pandas", version: "2.1.4" },
  { name: "scikit-learn", version: "1.3.2" },
  { name: "xgboost", version: "2.0.3" },
  { name: "lightgbm", version: "4.6.0" },
  { name: "catboost", version: "1.2.3" },
  { name: "torch", version: "2.6.0" },
  { name: "torchvision", version: "0.21.0" },
  { name: "torchaudio", version: "2.6.0" },
  { name: "tensorflow", version: "2.14.0" },
  { name: "joblib", version: "1.3.2" },
  { name: "tqdm", version: "4.66.1" },
  { name: "cloudpickle", version: "3.0.0" },
];

export function FileFormatSection() {
  return (
    <>
      <H2 id="phase-1">Phase 1: Build Your Model</H2>

      <H3 id="the-dataset">The Dataset</H3>
      <Callout variant="warning" title="Dataset will be shared at competition start">
        The dataset and full task description will be released when Phase 1 begins.
        You will receive a training CSV with feature columns and a{" "}
        <InlineCode>label</InlineCode> column. Your goal is to predict the labels
        on a hidden validation set as accurately as possible.
      </Callout>

      <H3 id="solution-template">The solution.py Template</H3>
      <DocsProse>
        Your submission must include a <InlineCode>solution.py</InlineCode> file
        with exactly these 3 functions. Do not change the function signatures.
      </DocsProse>

      <CodeBlock
        language="python"
        filename="solution.py"
        code={SOLUTION_TEMPLATE}
        showLineNumbers
      />

      <DocsProse>
        Evalda calls these functions in order:{" "}
        <InlineCode>preprocess</InlineCode> →{" "}
        <InlineCode>load_model</InlineCode> →{" "}
        <InlineCode>predict</InlineCode>.
        Only <InlineCode>predict</InlineCode> is timed for the latency metric.
      </DocsProse>

      <H3 id="the-environment">The Environment</H3>
      <DocsProse>
        Your code runs inside a <strong>Python 3.10</strong> container with the
        following packages pre-installed:
      </DocsProse>

      <div className="my-5 rounded-lg border overflow-hidden text-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Package
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Version
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {PACKAGES.map((pkg) => (
                <tr key={pkg.name} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2 font-mono text-xs font-medium">{pkg.name}</td>
                  <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{pkg.version}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Callout variant="tip" title="Need extra packages?">
        List them in your <InlineCode>requirements.txt</InlineCode> and they’ll be
        installed before your code runs. You can add new packages, but you{" "}
        <strong>cannot modify the versions</strong> of the pre-installed ones.
      </Callout>

      <H3 id="submission-format">Packaging Your Submission</H3>
      <DocsProse>
        Your <InlineCode>.zip</InlineCode> must contain exactly these 3 files at the root level (no nested folders):
      </DocsProse>

      <FileTree
        nodes={[
          {
            type: "dir",
            name: "submission.zip",
            children: [
              { type: "file", name: "solution.py", comment: "required — your 3 functions" },
              { type: "file", name: "model.pkl", comment: "required — your trained model (model.*)" },
              { type: "file", name: "requirements.txt", comment: "required — can be empty" },
            ],
          },
        ]}
      />

      <Callout variant="warning" title="Model file naming">
        Your model file must be named <InlineCode>model.*</InlineCode> (e.g.{" "}
        <InlineCode>model.pkl</InlineCode>, <InlineCode>model.pt</InlineCode>,{" "}
        <InlineCode>model.onnx</InlineCode>). Exactly one model file is allowed.
        The <InlineCode>requirements.txt</InlineCode> is required even if empty.
      </Callout>

      <DocsDivider />
    </>
  );
}
