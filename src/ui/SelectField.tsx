import {
  Children,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type SelectHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import { ChevronDown } from "lucide-react";

type Option = { value: string; label: string; disabled: boolean };
export default function SelectField({
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId(),
    native = useRef<HTMLSelectElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    root = useRef<HTMLDivElement>(null),
    [open, setOpen] = useState(false),
    [label, setLabel] = useState("선택");
  const options: Option[] = Children.toArray(children)
    .filter(isValidElement)
    .map((node) => {
      const p = (
        node as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>
      ).props;
      const label = Children.toArray(p.children)
        .map((child) =>
          typeof child === "string" || typeof child === "number" ? String(child) : "",
        )
        .join("");
      return { value: String(p.value ?? label), label, disabled: !!p.disabled };
    });
  const [internalValue, setInternalValue] = useState(() =>
    String(props.defaultValue ?? options[0]?.value ?? ""),
  );
  const controlled = props.value !== undefined;
  const value = String(controlled ? props.value : internalValue);
  const selected = options.find((o) => o.value === value);
  const ariaLabel = props["aria-label"];
  useEffect(() => {
    setLabel(
      ariaLabel || native.current?.closest("label")?.firstChild?.textContent?.trim() || "선택",
    );
  }, [ariaLabel]);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  useLayoutEffect(() => {
    if (open) {
      const index = Math.max(
        0,
        options.findIndex((o) => o.value === value),
      );
      const items = root.current?.querySelectorAll<HTMLButtonElement>("[role=option]");
      items?.[index]?.focus({ preventScroll: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus the chosen option only when the list opens, not on every value change.
  }, [open]);
  function choose(option: Option) {
    if (option.disabled) return;
    const el = native.current;
    if (el) {
      el.value = option.value;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <div
      className={`select-field ${open ? "is-open" : ""}`}
      ref={root}
      onKeyDownCapture={(e) => {
        if (open && e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }
      }}
    >
      <select
        {...props}
        onChange={(e) => {
          if (!controlled) setInternalValue(e.target.value);
          props.onChange?.(e);
        }}
        ref={native}
        tabIndex={-1}
        aria-hidden="true"
        className="select-field-native"
        onInvalid={(e) => {
          e.preventDefault();
          setOpen(true);
          trigger.current?.focus();
        }}
      >
        {children}
      </select>
      <button
        ref={trigger}
        type="button"
        className={`select-field-trigger ${value === "" ? "placeholder" : ""}`}
        disabled={props.disabled}
        aria-label={`${label}: ${selected?.label || "선택해 주세요"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(e) => {
          e.preventDefault();
          setOpen(!open);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{selected?.label || "선택해 주세요"}</span>
        <ChevronDown size={18} />
      </button>
      {open && (
        <div
          className="select-field-options"
          role="listbox"
          aria-label={label}
          id={id}
          onKeyDown={(e) => {
            const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=option]")];
            const index = items.indexOf(document.activeElement as HTMLButtonElement);
            let next = index;
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
              trigger.current?.focus();
              return;
            }
            if (e.key === "ArrowDown") next = (index + 1) % items.length;
            else if (e.key === "ArrowUp") next = (index - 1 + items.length) % items.length;
            else if (e.key === "Home") next = 0;
            else if (e.key === "End") next = items.length - 1;
            else if (e.key === "Tab") {
              setOpen(false);
              return;
            } else return;
            e.preventDefault();
            items[next]?.focus();
          }}
        >
          {/* A disabled empty option is only the prompt ("골라 주세요"), not a choice. */}
          {options
            .filter((o) => !(o.disabled && o.value === ""))
            .map((o) => (
              <button
                key={o.value}
                role="option"
                aria-selected={value === o.value}
                type="button"
                tabIndex={-1}
                disabled={o.disabled}
                onClick={(e) => {
                  e.preventDefault();
                  choose(o);
                }}
              >
                <span>{o.label}</span>
                {value === o.value && (
                  <img className="select-field-podongi" src="/characters/eoulleong.png" alt="" />
                )}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
