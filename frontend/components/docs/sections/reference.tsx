import { H2, DocsProse } from "@/components/docs/blocks/headings";
import { PropertyTable } from "@/components/docs/blocks/property-table";
import { Callout } from "@/components/docs/blocks/callout";

export function ReferenceSection() {
  return (
    <>
      <H2 id="predictions-csv-schema">predictions.csv Schema</H2>
      <DocsProse>Full field specification for the prediction output file.</DocsProse>

      <PropertyTable
        fields={[
          {
            name: "id",
            type: "integer",
            required: "required",
            description:
              "Test sample identifier. Must match the IDs in the provided test set exactly.",
          },
          {
            name: "label",
            type: "integer | float",
            required: "required",
            description:
              "Your model's predicted output for the corresponding test sample.",
          },
        ]}
      />

      <H2 id="error-codes">Error Codes</H2>
      <DocsProse>
        When a submission is rejected, the verdict message contains one of the following codes to
        help you diagnose the issue quickly.
      </DocsProse>

      <PropertyTable
        fields={[
          {
            name: "E001",
            type: "format",
            description: "Archive is not a valid .zip file or is corrupted.",
          },
          {
            name: "E002",
            type: "format",
            description: "predictions.csv not found at the root of the archive.",
          },
          {
            name: "E003",
            type: "format",
            description:
              "predictions.csv is missing the required id or label columns.",
          },
          {
            name: "E004",
            type: "validation",
            description:
              "Row count in predictions.csv does not match the test set.",
          },
          {
            name: "E005",
            type: "validation",
            description:
              "One or more id values do not match the test set.",
          },
          {
            name: "E006",
            type: "validation",
            description: "label column contains non-numeric or NaN values.",
          },
          {
            name: "E007",
            type: "limit",
            description: "Archive exceeds the 50 MB size limit.",
          },
          {
            name: "E500",
            type: "internal",
            description:
              "Internal judge error. Contact organizers with your submission ID.",
          },
        ]}
      />

      <Callout variant="info" title="Need help?">
        If a submission is stuck in &quot;Processing&quot; for more than a few minutes, check the
        Submissions History on your Team Dashboard for an error code, then reach out to the
        organizers.
      </Callout>
    </>
  );
}
