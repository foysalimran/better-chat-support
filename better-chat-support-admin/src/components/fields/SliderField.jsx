import { Input } from "@/components/ui/input";
export default function SliderField({ value = 0, onChange, min = 0, max = 100, step = 1, unit = "" }) {
  const numVal = Number(value) || 0;
  return (
    <div className="flex items-center gap-3 max-w-lg">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={numVal}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-primary"
      />
      <div className="flex items-center gap-1">
        <Input
          type="number"
          min={min}
          max={max}
          step={step}
          value={numVal}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-8 w-20 px-2 text-center"
        />
        {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
      </div>
    </div>
  );
}
