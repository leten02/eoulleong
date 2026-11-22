// Says what is still missing while a submit button cannot be pressed.
export default function DisabledHint({ reason }: { reason: string | false | null | undefined }) {
  return reason ? (
    <p className="disabled-hint" role="status">
      {reason}
    </p>
  ) : null;
}
