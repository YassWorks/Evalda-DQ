import { H2, H3, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { CodeBlock, InlineCode } from "@/components/docs/blocks/code-block";
import { FileTree } from "@/components/docs/blocks/file-tree";

export function FileFormatSection() {
  return (
    <>
      <H2 id="preparing-your-solution">Preparing Your Solution</H2>
      <DocsProse>
        Evalda does not execute your code. You run your model locally, generate predictions on the
        held-out test set, and submit the output file. The judge validates the format and scores
        your predictions against the ground truth.
      </DocsProse>

      <Callout variant="tip" title="Run inference offline">
        You are free to use any framework — scikit-learn, PyTorch, TensorFlow, XGBoost, etc. —
        and any publicly available pre-trained models unless otherwise restricted by the organizers
        for a specific round.
      </Callout>

      <H2 id="file-format">File Format</H2>

      <H3 id="predictions-csv-format">predictions.csv format</H3>
      <DocsProse>
        Your submission must contain a <InlineCode>predictions.csv</InlineCode> file at the root
        of the ZIP archive. The file must have exactly two columns:{" "}
        <InlineCode>id</InlineCode> and <InlineCode>label</InlineCode>.
      </DocsProse>

      <CodeBlock
        filename="predictions.csv"
        language="csv"
        code={`id,label
1,0
2,1
3,1
4,0
5,1`}
      />

      <Callout variant="warning" title="Row count must match exactly">
        The number of rows in <InlineCode>predictions.csv</InlineCode> must match the test set
        exactly. Missing or extra rows will result in a rejected submission — and your attempt
        will <strong>not</strong> be consumed.
      </Callout>

      <H3 id="archive-structure">Archive structure</H3>
      <DocsProse>
        The ZIP archive must contain at least a <InlineCode>predictions.csv</InlineCode> at the
        root level. All other files are optional.
      </DocsProse>

      <FileTree
        nodes={[
          {
            type: "dir",
            name: "submission.zip",
            children: [
              { type: "file", name: "predictions.csv", comment: "required" },
              {
                type: "dir",
                name: "model/",
                comment: "optional",
                children: [
                  { type: "file", name: "model.pkl" },
                  { type: "file", name: "config.json" },
                ],
              },
              { type: "file", name: "requirements.txt", comment: "optional" },
              { type: "file", name: "README.md", comment: "optional" },
            ],
          },
        ]}
      />

      <DocsDivider />
    </>
  );
}
