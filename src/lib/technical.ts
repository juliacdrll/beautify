// Campos técnicos por especialidade. Só os campos da especialidade do serviço aparecem.
// Para uma nova especialidade, adicione aqui uma entrada com o mesmo id de specialties.ts.
export type TechnicalField = { key: string; label: string; options?: string[]; multiline?: boolean }

export const TECHNICAL_FIELDS: Record<string, TechnicalField[]> = {
  'extensao-cilios': [
    { key: 'tecnica', label: 'Técnica', options: ['Clássico', 'Volume russo', 'Híbrido', 'Mega volume', 'Wet look'] },
    { key: 'curvatura', label: 'Curvatura', options: ['J', 'B', 'C', 'CC', 'D', 'L'] },
    { key: 'espessura', label: 'Espessura', options: ['0.03', '0.05', '0.07', '0.10', '0.12'] },
    { key: 'comprimentos', label: 'Comprimentos' },
    { key: 'efeito', label: 'Efeito desejado' },
    { key: 'mapeamento', label: 'Mapeamento dos cílios', multiline: true },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
  manicure: [
    { key: 'procedimento', label: 'Procedimento', options: ['Esmaltação', 'Esmaltação em gel', 'Pedicure', 'Spa dos pés', 'Manutenção'] },
    { key: 'cor', label: 'Cor / esmalte' },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
  'alongamento-unhas': [
    { key: 'tipo', label: 'Tipo de procedimento', options: ['Fibra de vidro', 'Gel', 'Acrigel', 'Molde F1', 'Manutenção'] },
    { key: 'tecnica', label: 'Técnica' },
    { key: 'formato', label: 'Formato', options: ['Quadrado', 'Quadrado arredondado', 'Oval', 'Amendoado', 'Stiletto'] },
    { key: 'comprimento', label: 'Comprimento' },
    { key: 'cor', label: 'Cor' },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações de manutenção', multiline: true },
  ],
  cabeleireiro: [
    { key: 'procedimento', label: 'Procedimento' },
    { key: 'cor', label: 'Cor e tonalidade' },
    { key: 'tecnica', label: 'Técnica' },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
  barbearia: [
    { key: 'procedimento', label: 'Procedimento' },
    { key: 'acabamento', label: 'Acabamento / máquina' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
  sobrancelhas: [
    { key: 'tecnica', label: 'Técnica', options: ['Henna', 'Design com pinça', 'Micropigmentação', 'Laminação'] },
    { key: 'formato', label: 'Formato' },
    { key: 'coloracao', label: 'Coloração' },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
  'estetica-facial': [
    { key: 'procedimento', label: 'Procedimento' },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
  'estetica-corporal': [
    { key: 'procedimento', label: 'Procedimento' },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
  maquiagem: [
    { key: 'estilo', label: 'Estilo de maquiagem' },
    { key: 'produtos', label: 'Produtos utilizados' },
    { key: 'observacoes', label: 'Observações', multiline: true },
  ],
}

export const fieldsForSpecialty = (specialtyId: string) => TECHNICAL_FIELDS[specialtyId] ?? [{ key: 'observacoes', label: 'Observações', multiline: true }]
