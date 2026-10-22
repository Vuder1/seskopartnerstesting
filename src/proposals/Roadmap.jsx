import Icon from '../components/Icon.jsx'
import { Panel, Tag } from './parts.jsx'
import { useHub } from './hubStore.jsx'

// Phased plan for turning the SESKO Hub guidelines into the real portal.
// "live" = already in the portal, "now" = prototyped on these pages, "later" = planned.
const ROADMAP = {
  en: {
    title: 'Making it real, step by step',
    sub: 'Small phases, each usable on its own. The order below is a suggestion - SESKO management decides what comes first.',
    you: 'You get', needs: 'Needed from SESKO', phase: 'Phase',
    status: { live: 'Live in the portal', now: 'Prototyped on these pages', later: 'Planned' },
    phases: [
      {
        state: 'live', t: 'The portal today',
        get: ['Partner registration, approval and a directory of firms', 'Project tracker with stages, documents and specs', 'Internal notes, staff assignments and inquiry stats', 'AI e-mail triage - drafts that a person reviews', 'Two mailboxes connected, video uploads'],
        needs: 'Nothing - this already runs.',
      },
      {
        state: 'now', t: 'Project card and the 01–07 template',
        get: ['Every project follows the same seven stages', 'Key facts and the four key dates on one card', 'A readable edit page - the three proposals here', 'Changes save automatically'],
        needs: 'Pick a proposal (or a mix) and confirm the seven stage names.',
      },
      {
        state: 'later', t: 'Real projects in, pilot',
        get: ['The current Excel imported into the new fields', '2–3 live projects run next to the Excel', 'Fix whatever the team finds awkward'],
        needs: 'The current Excel and 2–3 projects for the pilot.',
      },
      {
        state: 'later', t: 'Change log and Attention queue',
        get: ['Every change recorded: who, when, what, and who it affects (Sales / Production / Both / Neutral)', 'A "Needs attention" list, so nobody re-reads the whole Excel', 'A "Got it" button to acknowledge a change'],
        needs: 'Which changes should alert which role.',
      },
      {
        state: 'later', t: 'Gates and roles',
        get: ['Kickoff lock - six checks, fail closed', 'Shop drawings released, then approved by the client; cutting only after both', 'An owner exception is recorded, never silent', 'Roles decide who may edit what'],
        needs: 'The list of roles and who approves what.',
      },
      {
        state: 'later', t: 'Containers and the client view',
        get: ['Containers with packing method and photos', 'The client sees progress, dates, containers and released documents', 'Order value, queue, internal notes and the change log never reach the client'],
        needs: 'Confirm exactly what the client may see.',
      },
      {
        state: 'later', t: 'Messages and AI helpers',
        get: ['Mail and WhatsApp threads attached to the project, with a "waiting for reply" flag', 'Agents draft quotes, replies and summaries; a person reviews and sends', 'An agent never sends or changes anything on its own'],
        needs: 'Which channels first, and which drafts are worth automating.',
      },
    ],
    principlesTitle: 'Rules we build by',
    principles: ['Fields and states first, screens second, AI last.', 'Agents draft, people approve.', 'Decisions stay with SESKO management.', 'Sensitive data never reaches the client.', 'Each phase works on its own from the day it ships.'],
  },
  pl: {
    title: 'Wdrażamy po kolei',
    sub: 'Małe fazy, każda użyteczna samodzielnie. Poniższa kolejność to propozycja - o tym, co pierwsze, decyduje zarząd SESKO.',
    you: 'Dostajecie', needs: 'Potrzebne od SESKO', phase: 'Faza',
    status: { live: 'Działa w portalu', now: 'Prototyp na tych stronach', later: 'Planowane' },
    phases: [
      {
        state: 'live', t: 'Portal dzisiaj',
        get: ['Rejestracja i zatwierdzanie partnerów, katalog firm', 'Śledzenie projektów z etapami, dokumenty i specyfikacje', 'Notatki wewnętrzne, przypisania pracowników i statystyki zapytań', 'Triaż maili przez AI - szkice do sprawdzenia przez człowieka', 'Dwie skrzynki pocztowe, wgrywanie wideo'],
        needs: 'Nic - to już działa.',
      },
      {
        state: 'now', t: 'Karta projektu i szablon 01–07',
        get: ['Każdy projekt przechodzi te same siedem etapów', 'Kluczowe dane i cztery kluczowe daty na jednej karcie', 'Czytelna strona edycji - trzy propozycje tutaj', 'Zmiany zapisują się automatycznie'],
        needs: 'Wybór propozycji (lub połączenia) i potwierdzenie siedmiu nazw etapów.',
      },
      {
        state: 'later', t: 'Prawdziwe projekty i pilotaż',
        get: ['Obecny Excel zaimportowany do nowych pól', '2–3 żywe projekty równolegle z Excelem', 'Poprawki tego, co zespół uzna za niewygodne'],
        needs: 'Obecny Excel i 2–3 projekty do pilotażu.',
      },
      {
        state: 'later', t: 'Dziennik zmian i kolejka uwagi',
        get: ['Każda zmiana zapisana: kto, kiedy, co i kogo dotyczy (Sprzedaż / Produkcja / Obie / Neutralny)', 'Lista „Wymaga uwagi”, żeby nikt nie czytał całego Excela od nowa', 'Przycisk „Przyjęto” do potwierdzenia zmiany'],
        needs: 'Które zmiany mają alarmować którą rolę.',
      },
      {
        state: 'later', t: 'Bramki i role',
        get: ['Blokada Kickoffu - sześć kontroli, fail closed', 'Rysunki najpierw zwolnione, potem zatwierdzone przez klienta; cięcie dopiero po obu', 'Wyjątek prezesa jest zapisany, nigdy po cichu', 'Role decydują, kto co może edytować'],
        needs: 'Lista ról i kto co zatwierdza.',
      },
      {
        state: 'later', t: 'Kontenery i widok klienta',
        get: ['Kontenery ze sposobem pakowania i zdjęciami', 'Klient widzi postęp, daty, kontenery i zwolnione dokumenty', 'Wartość zamówienia, kolejka, notatki wewnętrzne i dziennik zmian nigdy nie trafiają do klienta'],
        needs: 'Potwierdzenie, co dokładnie może widzieć klient.',
      },
      {
        state: 'later', t: 'Wiadomości i pomocnicy AI',
        get: ['Wątki mailowe i WhatsApp przypięte do projektu, z flagą „czeka na odpowiedź”', 'Agenci przygotowują szkice ofert, odpowiedzi i podsumowań; człowiek sprawdza i wysyła', 'Agent niczego sam nie wysyła ani nie zmienia'],
        needs: 'Które kanały najpierw i które szkice warto automatyzować.',
      },
    ],
    principlesTitle: 'Zasady, wedle których budujemy',
    principles: ['Najpierw pola i stany, potem ekrany, AI na końcu.', 'Agenci szkicują, ludzie zatwierdzają.', 'Decyzje zostają po stronie zarządu SESKO.', 'Dane wrażliwe nigdy nie trafiają do klienta.', 'Każda faza działa samodzielnie od dnia wdrożenia.'],
  },
}

const TONE = { live: 'ok', now: 'accent', later: 'muted' }

export default function Roadmap() {
  const { locale } = useHub()
  const r = ROADMAP[locale] || ROADMAP.en

  return (
    <div className="grid gap-5">
      <Panel eyebrow={r.title}>
        <p className="-mt-2 max-w-3xl text-[13px] leading-relaxed text-muted">{r.sub}</p>
      </Panel>

      <ol className="grid gap-4">
        {r.phases.map((ph, i) => (
          <li key={ph.t} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
            <div className="flex flex-col items-center">
              <span className={`grid h-9 w-9 flex-none place-items-center rounded-full border-2 text-[12px] font-extrabold ${
                ph.state === 'live' ? 'border-ok bg-ok text-white' : ph.state === 'now' ? 'border-accent-500 bg-white text-accent-600 ring-4 ring-accent-500/15' : 'border-line bg-white text-muted-2'
              }`}>
                {ph.state === 'live' ? <Icon name="check" className="h-4 w-4" stroke={2.8} /> : i}
              </span>
              {i < r.phases.length - 1 && <span className="mt-1 w-0.5 flex-1 rounded bg-line" />}
            </div>

            <section className="panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="eyebrow">{r.phase} {i}</p>
                  <h3 className="mt-1 text-[16px] font-extrabold tracking-[-0.03em] text-navy">{ph.t}</h3>
                </div>
                <Tag tone={TONE[ph.state]}>{r.status[ph.state]}</Tag>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <div>
                  <p className="eyebrow">{r.you}</p>
                  <ul className="mt-2 grid gap-1.5">
                    {ph.get.map((g) => (
                      <li key={g} className="flex items-start gap-2 text-[13px] leading-snug text-navy-700">
                        <Icon name="check" className="mt-0.5 h-3.5 w-3.5 flex-none text-ok" stroke={2.4} />{g}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-line bg-surface-soft px-4 py-3">
                  <p className="eyebrow">{r.needs}</p>
                  <p className="mt-1.5 text-[13px] font-semibold leading-snug text-navy">{ph.needs}</p>
                </div>
              </div>
            </section>
          </li>
        ))}
      </ol>

      <Panel eyebrow={r.principlesTitle}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {r.principles.map((p) => (
            <li key={p} className="flex items-start gap-2.5 rounded-xl bg-surface-soft px-3.5 py-2.5 text-[13px] font-semibold text-navy">
              <Icon name="shield" className="mt-0.5 h-4 w-4 flex-none text-accent-600" />{p}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
