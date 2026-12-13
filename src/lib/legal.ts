// Dados de identificação usados nos Termos, na Política de Privacidade e na Política de Cookies.
// Preencha CNPJ e endereço antes de começar a cobrar pelo BEAUTIFY (Decreto 7.962/2013, art. 2º).
export const LEGAL = {
  product: 'BEAUTIFY',
  company: 'Alya Soluções Digitais',
  cnpj: '', // ex.: '12.345.678/0001-90'
  address: '', // ex.: 'Rua Exemplo, 100, Centro, Sorocaba/SP, CEP 18000-000'
  email: 'Alyasolucoes@gmail.com',
  forum: 'Sorocaba/SP',
  // Mude a versão sempre que alterar o texto. Quem aceitou a versão anterior é a referência para pedir novo aceite.
  termsVersion: '2026-12-12',
  privacyVersion: '2026-12-12',
  cookiesVersion: '2026-12-12',
  updatedAt: '12 de dezembro de 2026',
}

/** Linha de identificação da empresa: nome e, quando preenchidos, CNPJ e endereço. */
export function companyLine() {
  return [LEGAL.company, LEGAL.cnpj && `CNPJ ${LEGAL.cnpj}`, LEGAL.address].filter(Boolean).join(' · ')
}

export const COOKIE_NOTICE_KEY = 'beautify-aviso-cookies'
