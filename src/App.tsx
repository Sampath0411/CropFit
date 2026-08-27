import { useEffect } from 'react'
import { useCropFit } from './store'
import { ObservationPanel } from './components/ObservationPanel'
import { ExtractionCard } from './components/ExtractionCard'
import { RecommendationCard } from './components/RecommendationCard'
import { AlertsStrip } from './components/AlertsStrip'
import { PestRiskPanel } from './components/PestRiskPanel'
import { TimelinePanel } from './components/TimelinePanel'
import { FarmReport } from './components/FarmReport'

export default function App() {
  const products = useCropFit((s) => s.products)
  const productSource = useCropFit((s) => s.productSource)
  const busy = useCropFit((s) => s.busy)
  const view = useCropFit((s) => s.view)
  const lang = useCropFit((s) => s.lang)
  const setView = useCropFit((s) => s.setView)
  const toggleLang = useCropFit((s) => s.toggleLang)
  const init = useCropFit((s) => s.init)

  useEffect(() => {
    void init()
  }, [init])

  return (
    <main className="min-h-screen bg-paper pb-6 font-display text-ink">
      <header className="flex items-center justify-between border-b-2 border-ink px-6 py-3">
        <span className="text-xl font-bold tracking-tight uppercase">
          CropFit<span className="text-flame">AI</span>
        </span>
        <div className="flex items-center gap-3 text-[11px] font-bold tracking-widest uppercase">
          <span className="hidden border border-ink bg-white px-2 py-0.5 md:inline">
            DB: {productSource} ({products.length})
          </span>
          <div className="flex border-2 border-ink">
            {(['en', 'te'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => void toggleLang().catch(() => {})}
                disabled={lang === l}
                className={`px-2 py-0.5 ${lang === l ? 'bg-ink text-paper' : 'bg-white hover:bg-acid'}`}
                aria-label={l === 'en' ? 'English' : 'తెలుగు'}
              >
                {l === 'en' ? 'EN' : 'తే'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <nav className="flex gap-2 px-6 pt-4" aria-label="Views">
        {(
          [
            ['workspace', 'Workspace'],
            ['report', 'Farm report'],
          ] as const
        ).map(([v, lbl]) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`border-2 border-ink px-3 py-1 text-xs font-bold uppercase tracking-widest ${
              view === v ? 'bg-acid shadow-[3px_3px_0_0_#111]' : 'bg-white hover:bg-paper'
            }`}
            aria-current={view === v ? 'page' : undefined}
          >
            {lbl}
          </button>
        ))}
      </nav>

      <section className="px-6 pt-6 pb-5">
        <h1 className="max-w-4xl text-3xl leading-[0.95] font-bold uppercase md:text-4xl">
          The farm thinks before it sprays<span className="text-flame">.</span>
        </h1>
      </section>

      {view === 'workspace' ? (
        <div className="space-y-5 px-6">
          <AlertsStrip />
          <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
            <ObservationPanel />
            <div className={`space-y-4 transition-opacity ${busy ? 'opacity-40' : ''}`}>
              <ExtractionCard />
              <RecommendationCard />
              <PestRiskPanel />
            </div>
          </section>
          <TimelinePanel />
        </div>
      ) : (
        <div className="px-6">
          <FarmReport />
        </div>
      )}

      <footer className="mt-8 flex h-3 print:hidden">
        <div className="flex-1 bg-acid" />
        <div className="flex-1 bg-flame" />
        <div className="flex-1 bg-ink" />
      </footer>
    </main>
  )
}
