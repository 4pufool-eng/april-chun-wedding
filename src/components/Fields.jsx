/** Form controls matching the Figma components: Input Field, Dropdown, Radio Option, Textarea. */
const box = (error) =>
  `w-full rounded-lg bg-white text-ink placeholder:text-muted outline-none transition-[border-color] ${
    error ? 'border-2 border-burgundy' : 'border border-line focus:border-burgundy'
  }`;

function Helper({ id, error, children }) {
  if (error) return <p id={id} className="text-[12px] font-medium text-ink">⚠ {error}</p>;
  if (!children) return null;
  return <p id={id} className="text-[12px] text-muted">{children}</p>;
}

export function TextField({ id, label, helper, error, className = '', ...props }) {
  const hid = `${id}-help`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[14px] font-medium text-ink">{label}</label>
      <input
        id={id}
        className={`${box(error)} h-12 px-[14px]`}
        aria-invalid={!!error}
        aria-describedby={helper || error ? hid : undefined}
        {...props}
      />
      <Helper id={hid} error={error}>{helper}</Helper>
    </div>
  );
}

export function SelectField({ id, label, error, options, placeholder, ...props }) {
  const hid = `${id}-help`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-medium text-ink">{label}</label>
      <div className="relative">
        <select
          id={id}
          className={`${box(error)} h-12 appearance-none pl-[14px] pr-10 ${props.value ? '' : 'text-muted'}`}
          aria-invalid={!!error}
          aria-describedby={error ? hid : undefined}
          {...props}
        >
          <option value="" disabled>{placeholder}</option>
          {options.map((o) => <option key={o.value} value={o.value} className="text-ink">{o.label}</option>)}
        </select>
        <span className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 text-[15px] text-burgundy" aria-hidden="true">▾</span>
      </div>
      <Helper id={hid} error={error} />
    </div>
  );
}

export function TextArea({ id, label, max, value, ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-medium text-ink">{label}</label>
      <textarea
        id={id}
        value={value}
        maxLength={max}
        className={`${box(false)} h-[120px] resize-none p-[14px] leading-[1.4]`}
        aria-describedby={`${id}-count`}
        {...props}
      />
      <p id={`${id}-count`} className="text-right text-[12px] text-muted">{value.length} / {max}</p>
    </div>
  );
}

/** One selectable row. Uses a real radio input so it works with keyboard and screen readers. */
export function RadioOption({ name, value, checked, onChange, onClick, label, error, id }) {
  const selected = checked;
  const frame = selected
    ? 'bg-panel border-2 border-burgundy'
    : error
      ? 'bg-white border-2 border-burgundy'
      : 'bg-white border border-line';
  return (
    <label htmlFor={id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-[14px] py-3 ${frame}`}>
      <input id={id} type="radio" name={name} value={value} checked={checked} onChange={onChange} onClick={onClick} className="peer sr-only" />
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 bg-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-wine ${
          selected ? 'border-burgundy' : 'border-rose'
        }`}
        aria-hidden="true"
      >
        {selected && <span className="h-2.5 w-2.5 rounded-full bg-burgundy" />}
      </span>
      <span className="text-[15px] leading-[18px] text-ink">{label}</span>
    </label>
  );
}

export function Banner({ tone = 'error', title, children, innerRef }) {
  const edge = tone === 'error' ? 'border-burgundy bg-banner' : 'border-rose bg-panel';
  return (
    <div
      ref={innerRef}
      tabIndex={-1}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex flex-col gap-1 rounded-[10px] border-l-4 px-4 py-[14px] outline-none ${edge}`}
    >
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      <p className="text-[13px] leading-[1.35] text-burgundy">{children}</p>
    </div>
  );
}
