/** One choice in a list, with a line that explains it. */
export function AppOption({
  type = "radio",
  name,
  title,
  note,
  checked,
  disabled,
  onPick,
}: {
  type?: "radio" | "checkbox";
  name: string;
  title: string;
  note?: string;
  checked: boolean;
  disabled?: boolean;
  onPick: () => void;
}) {
  return (
    <label className="app-option">
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={onPick} />
      <span>
        {title}
        {note && <small>{note}</small>}
      </span>
    </label>
  );
}
