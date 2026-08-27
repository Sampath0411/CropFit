import { useRef, useState } from 'react'
import { useCropFit } from '../store'
import { CROPS, STAGES, TARGETS, label } from '../lib/vocab'

export function ObservationPanel() {
  const { busy, error, analyze } = useCropFit()
  const soilCard = useCropFit((s) => s.soilCard)
  const parseSoilReport = useCropFit((s) => s.parseSoilReport)
  const applySoilCard = useCropFit((s) => s.applySoilCard)
  const clearSoilCard = useCropFit((s) => s.clearSoilCard)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [cropSel, setCropSel] = useState('')
  const [stageSel, setStageSel] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [phIn, setPhIn] = useState('')
  const [omIn, setOmIn] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const soilRef = useRef<HTMLInputElement>(null)

  const toggleTarget = (t: string) =>
    setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]))

  const saveManualSoil = () => {
    const ph = phIn.trim() === '' ? null : Number(phIn)
    const om = omIn.trim() === '' ? null : Number(omIn)
    if (ph != null && !Number.isFinite(ph)) return
    if (om != null && !Number.isFinite(om)) return
    if (ph == null && om == null) return
    applySoilCard({ ph, organic_matter_pct: om }, 'manual')
  }

  const onPickFile = (f: File | null) => {
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : null)
  }

  const submit = () =>
    analyze({
      text: text.trim() || undefined,
      file,
      chips: {
        crop: cropSel || undefined,
        stage: stageSel || undefined,
        targets: picked,
      },
    })

  return (
    <section className="border-2 border-ink bg-white shadow-[4px_4px_0_0_#111]">
      <header className="flex items-center justify-between bg-ink px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper">
          01 · Field observation
        </span>
        <span className="text-[10px] uppercase tracking-widest text-acid">Telugu ok</span>
      </header>

      <div className="space-y-4 p-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Describe what you see — yellow leaves, spots on bolls, wilting after rain…"
          className="w-full resize-none border-2 border-ink bg-paper px-3 py-2 text-sm outline-none placeholder:text-ink/40 focus:bg-white"
        />

        <div className="flex items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="border-2 border-ink bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-widest hover:bg-acid"
          >
            {file ? 'Change photo' : '+ Leaf photo'}
          </button>
          {preview && (
            <div className="flex items-center gap-2">
              <img src={preview} alt="field" className="h-10 w-14 border-2 border-ink object-cover" />
              <button
                type="button"
                onClick={() => onPickFile(null)}
                className="text-xs font-bold uppercase text-flame"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        <div className="border-2 border-dashed border-ink/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-ink/60">
              Soil health card
            </span>
            {soilCard && (
              <button
                type="button"
                onClick={clearSoilCard}
                className="text-xs font-bold uppercase text-flame"
              >
                ✕ clear
              </button>
            )}
          </div>

          {soilCard ? (
            <p className="mt-1.5 text-sm font-medium">
              pH {soilCard.facts.ph ?? '—'} · {soilCard.facts.organic_matter_pct ?? '—'}% OM{' '}
              <span className="text-[10px] font-bold uppercase tracking-widest text-ink/40">
                from {soilCard.source}
              </span>
            </p>
          ) : (
            <>
              <input
                ref={soilRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void parseSoilReport(f)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => soilRef.current?.click()}
                className="mt-1.5 border-2 border-ink bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-widest hover:bg-acid disabled:opacity-50"
              >
                + Upload PDF / photo
              </button>
              <details className="mt-2">
                <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-widest text-ink/40 hover:text-ink">
                  Or enter values manually ▾
                </summary>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="14"
                    placeholder="pH"
                    value={phIn}
                    onChange={(e) => setPhIn(e.target.value)}
                    className="w-16 border-2 border-ink bg-paper px-2 py-1 text-sm outline-none focus:bg-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="OM %"
                    value={omIn}
                    onChange={(e) => setOmIn(e.target.value)}
                    className="w-20 border-2 border-ink bg-paper px-2 py-1 text-sm outline-none focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={saveManualSoil}
                    className="border-2 border-ink bg-white px-2 py-1 text-[11px] font-bold uppercase tracking-widest hover:bg-acid"
                  >
                    Save
                  </button>
                </div>
              </details>
            </>
          )}
        </div>

        <details className="group border-2 border-dashed border-ink/40 p-3">
          <summary className="cursor-pointer text-xs font-bold uppercase tracking-widest text-ink/60 group-open:text-ink">
            No AI key? Pick manually ▾
          </summary>
          <div className="mt-3 space-y-3">
            <div className="flex gap-3">
              <select
                value={cropSel}
                onChange={(e) => setCropSel(e.target.value)}
                className="w-1/2 border-2 border-ink bg-paper px-2 py-1.5 text-sm"
              >
                <option value="">Crop…</option>
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {label(c)}
                  </option>
                ))}
              </select>
              <select
                value={stageSel}
                onChange={(e) => setStageSel(e.target.value)}
                className="w-1/2 border-2 border-ink bg-paper px-2 py-1.5 text-sm"
              >
                <option value="">Stage…</option>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TARGETS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTarget(t)}
                  className={`border-2 border-ink px-2 py-0.5 text-[11px] font-medium ${
                    picked.includes(t) ? 'bg-acid' : 'bg-white hover:bg-paper'
                  }`}
                >
                  {label(t)}
                </button>
              ))}
            </div>
          </div>
        </details>

        {error && (
          <p className="border-2 border-flame bg-flame/10 px-3 py-2 text-xs leading-relaxed text-flame">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="w-full border-2 border-ink bg-acid py-3 text-sm font-bold uppercase tracking-[0.2em] shadow-[3px_3px_0_0_#111] transition-transform hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none disabled:opacity-50"
        >
          {busy ? 'Analyzing…' : 'Analyze field'}
        </button>
      </div>
    </section>
  )
}
