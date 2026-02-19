import { H2, H3, DocsProse } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { InlineCode } from "@/components/docs/blocks/code-block";

const MODEL_EXTENSIONS = [
  { ext: ".pkl", framework: "scikit-learn / joblib" },
  { ext: ".joblib", framework: "joblib" },
  { ext: ".pt / .pth", framework: "PyTorch" },
  { ext: ".h5", framework: "Keras / TensorFlow" },
  { ext: ".pb", framework: "TensorFlow SavedModel" },
  { ext: ".keras", framework: "Keras 3" },
  { ext: ".tflite", framework: "TensorFlow Lite" },
  { ext: ".onnx", framework: "ONNX" },
  { ext: ".safetensors", framework: "Hugging Face safetensors" },
  { ext: ".bin", framework: "Generic binary" },
];

const CONSTRAINTS = [
  { label: "Max upload size", value: "50 MB" },
  { label: "Accepted format", value: ".zip only" },
  { label: "Archive structure", value: "Flat (no nested folders)" },
  { label: "Required files", value: "solution.py, model.*, requirements.txt" },
  { label: "Model files", value: "Exactly 1, named model.*" },
  { label: "Python version", value: "3.10" },
  { label: "Execution timeout", value: "120 seconds" },
  { label: "Memory limit", value: "1 GB" },
  { label: "Network access", value: "None (sandboxed)" },
];

export function ReferenceSection() {
  return (
    <>
      <H2 id="allowed-model-formats">Allowed Model Formats</H2>
      <DocsProse>
        Your model file must be named <InlineCode>model.&lt;ext&gt;</InlineCode> using
        one of the following extensions:
      </DocsProse>

      <div className="my-5 rounded-lg border overflow-hidden text-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Extension
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Framework
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {MODEL_EXTENSIONS.map((m) => (
                <tr key={m.ext} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2 font-mono text-xs font-medium">{m.ext}</td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">{m.framework}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <H2 id="submission-constraints">Submission Constraints</H2>

      <div className="my-5 rounded-lg border overflow-hidden text-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Constraint
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Value
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {CONSTRAINTS.map((c) => (
                <tr key={c.label} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2 text-xs font-medium">{c.label}</td>
                  <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{c.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Callout variant="info" title="Need help?">
        If a submission is stuck in &quot;Processing&quot; for too long, check the
        Submissions History on your Team Dashboard for details. If the issue persists,
        reach out to the organizers with your submission ID.
      </Callout>
    </>
  );
}
