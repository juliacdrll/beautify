import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Check, ImagePlus, Trash2 } from 'lucide-react'
import { Button, Card, Feedback, Field, IconButton, inputClass, Badge } from '../components/ui'
import { LogoMark } from '../components/Brand'
import { LOGO_OPTIONS, prepareImage } from '../lib/image'
import { SPECIALTIES } from '../lib/specialties'
import { useStore } from '../lib/store'
import { WEEKDAYS, type Business, type DaySchedule, type Service, type Weekday } from '../lib/types'

const STEPS = ['Sobre o negócio', 'Especialidades', 'Estrutura', 'Serviços', 'Horários']

const emptyService = {
  name: '',
  category: '',
  description: '',
  price: '',
  duration: '60',
  interval: '0',
  prepTime: '0',
  availability: 'todos' as Service['availability'],
  requiresDeposit: false,
}

export function OnboardingPage() {
  const { business } = useStore()
  if (!business) return <Navigate to="/entrar" replace />
  if (business.onboardingCompleted) return <Navigate to="/" replace />
  return <OnboardingFlow business={business} />
}

function OnboardingFlow({ business }: { business: Business }) {
  const { updateBusiness, addService, removeService } = useStore()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  // Rascunho local de cada etapa, gravado ao avançar
  const [info, setInfo] = useState({
    name: business.name,
    logo: business.logo,
    description: business.description,
    city: business.city,
    address: business.address,
    homeService: business.homeService,
    phone: business.phone,
  })
  const [specialties, setSpecialties] = useState<string[]>(business.specialties)
  const [teamMode, setTeamMode] = useState<Business['teamMode']>(business.teamMode)
  const [wantsTeam, setWantsTeam] = useState(business.wantsTeamMembers)
  const [schedule, setSchedule] = useState(business.schedule)
  const [svc, setSvc] = useState(emptyService)
  const [svcError, setSvcError] = useState('')

  const goNext = (patch: Partial<Business>) => {
    updateBusiness(patch)
    setError('')
    setSaved('Etapa salva.')
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
    setTimeout(() => setSaved(''), 2000)
  }

  function handleStep1(e: FormEvent) {
    e.preventDefault()
    if (!info.name.trim()) return setError('Informe o nome comercial.')
    if (!info.city.trim()) return setError('Informe a cidade.')
    if (!info.address.trim() && !info.homeService) return setError('Informe o endereço ou marque atendimento em domicílio.')
    goNext({ ...info, name: info.name.trim() })
  }

  async function handleLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    const res = await prepareImage(file, LOGO_OPTIONS)
    if (!res.ok) return setError(res.error)
    setInfo((i) => ({ ...i, logo: res.data }))
  }

  function handleStep2(e: FormEvent) {
    e.preventDefault()
    if (specialties.length === 0) return setError('Selecione pelo menos uma especialidade.')
    goNext({ specialties })
  }

  function handleStep3(e: FormEvent) {
    e.preventDefault()
    goNext({ teamMode, wantsTeamMembers: teamMode === 'equipe' && wantsTeam })
  }

  function handleAddService() {
    setSvcError('')
    const price = Number(svc.price.replace(',', '.'))
    const duration = Number(svc.duration)
    if (!svc.name.trim()) return setSvcError('Informe o nome do procedimento.')
    if (!svc.category) return setSvcError('Escolha a categoria.')
    if (!(price >= 0) || svc.price === '') return setSvcError('Informe um valor válido.')
    if (!(duration > 0)) return setSvcError('A duração deve ser maior que zero.')
    addService({
      name: svc.name.trim(),
      category: svc.category,
      description: svc.description.trim(),
      price,
      duration,
      interval: Number(svc.interval) || 0,
      prepTime: Number(svc.prepTime) || 0,
      availability: svc.availability,
      requiresDeposit: svc.requiresDeposit,
    })
    setSvc({ ...emptyService, category: svc.category })
  }

  function handleStep5(e: FormEvent) {
    e.preventDefault()
    const anyOpen = Object.values(schedule).some((d) => d.open)
    if (!anyOpen) return setError('Marque pelo menos um dia de atendimento.')
    for (const d of Object.values(schedule)) {
      if (d.open && d.start >= d.end) return setError('O horário de encerramento deve ser depois do início.')
    }
    updateBusiness({ schedule, onboardingCompleted: true })
    navigate('/', { replace: true })
  }

  const setDay = (key: Weekday, patch: Partial<DaySchedule>) =>
    setSchedule((s) => ({ ...s, [key]: { ...s[key], ...patch } }))

  const toggleSpecialty = (id: string) =>
    setSpecialties((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  const selectedSpecialties = SPECIALTIES.filter((s) => business.specialties.includes(s.id))

  return (
    <div className="min-h-dvh bg-offwhite">
      <header className="flex items-center justify-between border-b border-blush bg-white px-6 py-4">
        <div className="flex items-center gap-3">
          <LogoMark height={30} />
          <span className="font-display text-sm font-semibold text-wine">beautify</span>
        </div>
        <p className="text-sm text-ink/60">
          Etapa {step + 1} de {STEPS.length}
        </p>
      </header>

      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[220px_1fr]">
        <ol className="flex gap-3 overflow-x-auto lg:flex-col lg:gap-1" aria-label="Etapas do onboarding">
          {STEPS.map((label, i) => {
            const done = i < step
            const current = i === step
            return (
              <li key={label} className="flex items-center gap-3 rounded-lg px-3 py-2" aria-current={current ? 'step' : undefined}>
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                    done ? 'bg-wine text-blush' : current ? 'bg-rose text-white' : 'bg-blush text-wine'
                  }`}
                >
                  {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                <span className={`whitespace-nowrap text-sm ${current ? 'font-semibold text-wine' : 'text-ink/60'}`}>{label}</span>
              </li>
            )
          })}
        </ol>

        <div>
          {step === 0 && (
            <StepCard title="Sobre o negócio" description="Essas informações aparecem na sua página pública.">
              <form onSubmit={handleStep1} className="space-y-5" noValidate>
                <div className="flex items-center gap-4">
                  <div className="grid size-20 place-items-center overflow-hidden rounded-xl border border-dashed border-blush bg-offwhite">
                    {info.logo ? <img src={info.logo} alt="Pré-visualização da logo do negócio" className="size-full object-cover" /> : <ImagePlus className="size-6 text-ink/40" aria-hidden />}
                  </div>
                  <div>
                    <label htmlFor="logo" className="inline-flex cursor-pointer text-sm font-medium text-rose hover:underline">
                      Enviar foto ou logo
                    </label>
                    <input id="logo" type="file" accept="image/*" className="sr-only" onChange={handleLogo} />
                    <p className="text-xs text-ink/60">PNG, JPG ou WebP de até 25 MB. A imagem é ajustada automaticamente.</p>
                  </div>
                </div>
                <Field label="Nome comercial" htmlFor="bname">
                  <input id="bname" className={inputClass} value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} />
                </Field>
                <Field label="Descrição" htmlFor="bdesc" hint="Conte em poucas linhas o seu trabalho.">
                  <textarea id="bdesc" rows={3} className={inputClass} value={info.description} onChange={(e) => setInfo({ ...info, description: e.target.value })} />
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Cidade" htmlFor="bcity">
                    <input id="bcity" className={inputClass} value={info.city} onChange={(e) => setInfo({ ...info, city: e.target.value })} />
                  </Field>
                  <Field label="Telefone de contato" htmlFor="bphone">
                    <input id="bphone" className={inputClass} inputMode="tel" value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} />
                  </Field>
                </div>
                <Field label="Endereço" htmlFor="baddr">
                  <input id="baddr" className={inputClass} value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} />
                </Field>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" className="size-4 accent-rose" checked={info.homeService} onChange={(e) => setInfo({ ...info, homeService: e.target.checked })} />
                  Atendo em domicílio
                </label>
                {error && <Feedback tone="error">{error}</Feedback>}
                <StepActions saved={saved} onBack={null} />
              </form>
            </StepCard>
          )}

          {step === 1 && (
            <StepCard title="Especialidades" description="A plataforma se adapta às especialidades escolhidas: campos de ficha e módulos técnicos.">
              <form onSubmit={handleStep2} className="space-y-6" noValidate>
                <div role="group" aria-label="Especialidades" className="flex flex-wrap gap-2">
                  {SPECIALTIES.map((s) => {
                    const on = specialties.includes(s.id)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleSpecialty(s.id)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm transition-colors ${
                          on ? 'border-rose bg-blush-light text-wine' : 'border-blush bg-white text-ink hover:border-rose/50'
                        }`}
                      >
                        {on && <Check className="size-3.5 text-rose" aria-hidden />}
                        {s.label}
                      </button>
                    )
                  })}
                </div>
                {error && <Feedback tone="error">{error}</Feedback>}
                <StepActions saved={saved} onBack={() => setStep(0)} />
              </form>
            </StepCard>
          )}

          {step === 2 && (
            <StepCard title="Estrutura de atendimento" description="Você trabalha sozinha ou com outras profissionais?">
              <form onSubmit={handleStep3} className="space-y-6">
                <fieldset className="space-y-3">
                  <legend className="mb-2 text-sm font-medium text-ink">Como você atende?</legend>
                  {(
                    [
                      ['solo', 'Trabalho sozinha'],
                      ['equipe', 'Tenho equipe'],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-blush bg-white px-4 py-3 text-sm has-[:checked]:border-rose has-[:checked]:bg-blush-light">
                      <input type="radio" name="teamMode" value={value} checked={teamMode === value} onChange={() => setTeamMode(value)} className="accent-rose" />
                      {label}
                    </label>
                  ))}
                </fieldset>
                {teamMode === 'equipe' && (
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" className="size-4 accent-rose" checked={wantsTeam} onChange={(e) => setWantsTeam(e.target.checked)} />
                    Quero cadastrar outras profissionais agora
                  </label>
                )}
                <StepActions saved={saved} onBack={() => setStep(1)} />
              </form>
            </StepCard>
          )}

          {step === 3 && (
            <StepCard title="Serviços" description="Cadastre os procedimentos. Você poderá editar depois.">
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nome do procedimento" htmlFor="sname">
                    <input id="sname" className={inputClass} value={svc.name} onChange={(e) => setSvc({ ...svc, name: e.target.value })} />
                  </Field>
                  <Field label="Categoria" htmlFor="scat" hint={selectedSpecialties.length ? undefined : 'Escolha especialidades na etapa 2.'}>
                    <select id="scat" className={inputClass} value={svc.category} onChange={(e) => setSvc({ ...svc, category: e.target.value })}>
                      <option value="">Selecione</option>
                      {selectedSpecialties.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Valor (R$)" htmlFor="sprice">
                    <input id="sprice" inputMode="decimal" className={inputClass} value={svc.price} onChange={(e) => setSvc({ ...svc, price: e.target.value })} />
                  </Field>
                  <Field label="Duração (minutos)" htmlFor="sdur">
                    <input id="sdur" inputMode="numeric" className={inputClass} value={svc.duration} onChange={(e) => setSvc({ ...svc, duration: e.target.value })} />
                  </Field>
                  <Field label="Tempo de preparação (min)" htmlFor="sprep">
                    <input id="sprep" inputMode="numeric" className={inputClass} value={svc.prepTime} onChange={(e) => setSvc({ ...svc, prepTime: e.target.value })} />
                  </Field>
                  <Field label="Retorno recomendado (dias)" htmlFor="sint" hint="0 = sem retorno programado.">
                    <input id="sint" inputMode="numeric" className={inputClass} value={svc.interval} onChange={(e) => setSvc({ ...svc, interval: e.target.value })} />
                  </Field>
                  <Field label="Disponibilidade" htmlFor="savail">
                    <select id="savail" className={inputClass} value={svc.availability} onChange={(e) => setSvc({ ...svc, availability: e.target.value as Service['availability'] })}>
                      <option value="todos">Todos os dias</option>
                      <option value="dias-uteis">Dias úteis</option>
                      <option value="fins-de-semana">Fins de semana</option>
                    </select>
                  </Field>
                  <Field label="Descrição" htmlFor="sdesc">
                    <input id="sdesc" className={inputClass} value={svc.description} onChange={(e) => setSvc({ ...svc, description: e.target.value })} />
                  </Field>
                </div>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" className="size-4 accent-rose" checked={svc.requiresDeposit} onChange={(e) => setSvc({ ...svc, requiresDeposit: e.target.checked })} />
                  Exigir sinal antecipado
                </label>
                {svcError && <Feedback tone="error">{svcError}</Feedback>}
                <div>
                  <Button variant="secondary" onClick={handleAddService}>
                    Adicionar serviço
                  </Button>
                </div>

                <div>
                  <h3 className="mb-3 text-sm">Serviços cadastrados ({business.services.length})</h3>
                  {business.services.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-blush bg-offwhite p-4 text-sm text-ink/60">Nenhum serviço ainda. Você pode continuar e cadastrar depois.</p>
                  ) : (
                    <ul className="divide-y divide-blush rounded-lg border border-blush bg-white">
                      {business.services.map((s) => (
                        <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink">{s.name}</p>
                            <p className="text-xs text-ink/60">
                              {s.duration} min · {s.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </p>
                          </div>
                          <Badge tone="rose">{SPECIALTIES.find((x) => x.id === s.category)?.label ?? 'Geral'}</Badge>
                          <IconButton label={`Remover ${s.name}`} onClick={() => removeService(s.id)} icon={<Trash2 className="size-4" aria-hidden />} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {saved && <Feedback tone="success">{saved}</Feedback>}
                <div className="flex items-center justify-between gap-3 border-t border-blush pt-6">
                  <Button variant="ghost" onClick={() => setStep(2)}>
                    Voltar
                  </Button>
                  <Button onClick={() => goNext({})}>Continuar</Button>
                </div>
              </div>
            </StepCard>
          )}

          {step === 4 && (
            <StepCard title="Horários de atendimento" description="Defina seus dias e horários. A agenda respeitará essas regras.">
              <form onSubmit={handleStep5} className="space-y-5" noValidate>
                <ul className="divide-y divide-blush rounded-lg border border-blush bg-white">
                  {WEEKDAYS.map(({ key, label }) => {
                    const d = schedule[key]
                    return (
                      <li key={key} className="grid gap-3 px-4 py-3 sm:grid-cols-[150px_1fr] sm:items-center">
                        <label className="flex items-center gap-2 text-sm font-medium text-ink">
                          <input type="checkbox" className="size-4 accent-rose" checked={d.open} onChange={(e) => setDay(key, { open: e.target.checked })} />
                          {label}
                        </label>
                        {d.open ? (
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <input aria-label={`${label}: início`} type="time" className={`${inputClass} w-auto`} value={d.start} onChange={(e) => setDay(key, { start: e.target.value })} />
                            <span className="text-ink/50">até</span>
                            <input aria-label={`${label}: fim`} type="time" className={`${inputClass} w-auto`} value={d.end} onChange={(e) => setDay(key, { end: e.target.value })} />
                            <span className="ml-2 text-ink/50">intervalo</span>
                            <input aria-label={`${label}: início do intervalo`} type="time" className={`${inputClass} w-auto`} value={d.breakStart} onChange={(e) => setDay(key, { breakStart: e.target.value })} />
                            <span className="text-ink/50">–</span>
                            <input aria-label={`${label}: fim do intervalo`} type="time" className={`${inputClass} w-auto`} value={d.breakEnd} onChange={(e) => setDay(key, { breakEnd: e.target.value })} />
                          </div>
                        ) : (
                          <p className="text-sm text-ink/50">Folga</p>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {error && <Feedback tone="error">{error}</Feedback>}
                <StepActions saved="" onBack={() => setStep(3)} submitLabel="Concluir configuração" />
              </form>
            </StepCard>
          )}
        </div>
      </div>
    </div>
  )
}

function StepCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Card className="p-6 sm:p-8">
      <h2 className="text-xl">{title}</h2>
      <p className="mb-6 mt-1 text-sm text-ink/70">{description}</p>
      {children}
    </Card>
  )
}

function StepActions({ saved, onBack, submitLabel = 'Continuar' }: { saved: string; onBack: (() => void) | null; submitLabel?: string }) {
  return (
    <div className="space-y-4 pt-2">
      {saved && <Feedback tone="success">{saved}</Feedback>}
      <div className="flex items-center justify-between gap-3 border-t border-blush pt-6">
        {onBack ? (
          <Button variant="ghost" onClick={onBack}>
            Voltar
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit">{submitLabel}</Button>
      </div>
    </div>
  )
}
