/** Cidades com página própria de SEO (landing pages) e filtro na vitrine. */
export interface City {
  name: string;
  uf: string;
  slug: string;
  state: string;
  bairros: string[];
}

const c = (name: string, uf: string, state: string, bairros: string[]): City => ({
  name,
  uf,
  state,
  bairros,
  slug:
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') +
    '-' +
    uf.toLowerCase(),
});

export const CITIES: City[] = [
  c('São Paulo', 'SP', 'São Paulo', ['Jardins', 'Moema', 'Itaim Bibi', 'Vila Olímpia', 'Pinheiros', 'Vila Mariana', 'Brooklin', 'Consolação', 'Tatuapé', 'Santana']),
  c('Rio de Janeiro', 'RJ', 'Rio de Janeiro', ['Copacabana', 'Ipanema', 'Leblon', 'Barra da Tijuca', 'Botafogo', 'Flamengo', 'Tijuca', 'Recreio', 'Centro', 'Lapa']),
  c('Belo Horizonte', 'MG', 'Minas Gerais', ['Savassi', 'Lourdes', 'Funcionários', 'Pampulha', 'Buritis', 'Centro', 'Sion', 'Belvedere']),
  c('Brasília', 'DF', 'Distrito Federal', ['Asa Sul', 'Asa Norte', 'Lago Sul', 'Águas Claras', 'Sudoeste', 'Taguatinga', 'Guará', 'Noroeste']),
  c('Curitiba', 'PR', 'Paraná', ['Batel', 'Água Verde', 'Centro', 'Bigorrilho', 'Cabral', 'Ecoville', 'Portão', 'Juvevê']),
  c('Porto Alegre', 'RS', 'Rio Grande do Sul', ['Moinhos de Vento', 'Bela Vista', 'Centro Histórico', 'Petrópolis', 'Menino Deus', 'Cidade Baixa', 'Auxiliadora']),
  c('Salvador', 'BA', 'Bahia', ['Barra', 'Ondina', 'Rio Vermelho', 'Pituba', 'Itaigara', 'Caminho das Árvores', 'Stella Maris', 'Graça']),
  c('Recife', 'PE', 'Pernambuco', ['Boa Viagem', 'Pina', 'Casa Forte', 'Graças', 'Espinheiro', 'Aflitos', 'Madalena']),
  c('Fortaleza', 'CE', 'Ceará', ['Meireles', 'Aldeota', 'Praia de Iracema', 'Mucuripe', 'Cocó', 'Varjota', 'Papicu']),
  c('Goiânia', 'GO', 'Goiás', ['Setor Bueno', 'Setor Marista', 'Setor Oeste', 'Jardim Goiás', 'Setor Sul', 'Setor Central']),
  c('Florianópolis', 'SC', 'Santa Catarina', ['Centro', 'Jurerê', 'Lagoa da Conceição', 'Trindade', 'Canasvieiras', 'Agronômica', 'Ingleses']),
  c('Campinas', 'SP', 'São Paulo', ['Cambuí', 'Taquaral', 'Barão Geraldo', 'Centro', 'Guanabara', 'Nova Campinas']),
  c('Manaus', 'AM', 'Amazonas', ['Adrianópolis', 'Vieiralves', 'Ponta Negra', 'Centro', 'Parque 10', 'Aleixo']),
  c('Belém', 'PA', 'Pará', ['Umarizal', 'Nazaré', 'Batista Campos', 'Reduto', 'Marco', 'Cidade Velha']),
  c('Vitória', 'ES', 'Espírito Santo', ['Praia do Canto', 'Jardim Camburi', 'Enseada do Suá', 'Jardim da Penha', 'Mata da Praia']),
  c('Natal', 'RN', 'Rio Grande do Norte', ['Ponta Negra', 'Tirol', 'Petrópolis', 'Lagoa Nova', 'Capim Macio']),
  c('João Pessoa', 'PB', 'Paraíba', ['Tambaú', 'Manaíra', 'Cabo Branco', 'Bessa', 'Miramar']),
  c('Maceió', 'AL', 'Alagoas', ['Pajuçara', 'Ponta Verde', 'Jatiúca', 'Cruz das Almas', 'Farol']),
  c('São Luís', 'MA', 'Maranhão', ['Ponta d’Areia', 'Renascença', 'Calhau', 'Cohama', 'Centro']),
  c('Teresina', 'PI', 'Piauí', ['Jóquei', 'Fátima', 'Ilhotas', 'Centro', 'São Cristóvão']),
  c('Aracaju', 'SE', 'Sergipe', ['Atalaia', 'Jardins', 'Grageru', '13 de Julho', 'Coroa do Meio']),
  c('Campo Grande', 'MS', 'Mato Grosso do Sul', ['Centro', 'Jardim dos Estados', 'Santa Fé', 'Chácara Cachoeira', 'Carandá Bosque']),
  c('Cuiabá', 'MT', 'Mato Grosso', ['Goiabeiras', 'Duque de Caxias', 'Jardim das Américas', 'Centro', 'Bosque da Saúde']),
  c('Santos', 'SP', 'São Paulo', ['Gonzaga', 'Boqueirão', 'Ponta da Praia', 'Embaré', 'Aparecida']),
  c('Guarulhos', 'SP', 'São Paulo', ['Centro', 'Vila Galvão', 'Macedo', 'Maia', 'Bosque Maia']),
  c('São Bernardo do Campo', 'SP', 'São Paulo', ['Centro', 'Rudge Ramos', 'Nova Petrópolis', 'Baeta Neves', 'Jardim do Mar']),
  c('Santo André', 'SP', 'São Paulo', ['Centro', 'Jardim', 'Vila Assunção', 'Campestre', 'Vila Bastos']),
  c('Osasco', 'SP', 'São Paulo', ['Centro', 'Vila Yara', 'Bela Vista', 'Presidente Altino', 'Km 18']),
  c('Ribeirão Preto', 'SP', 'São Paulo', ['Jardim Botânico', 'Centro', 'Ribeirânia', 'Jardim Irajá', 'Nova Aliança']),
  c('Sorocaba', 'SP', 'São Paulo', ['Campolim', 'Centro', 'Jardim Faculdade', 'Vergueiro', 'Santa Rosália']),
  c('São José dos Campos', 'SP', 'São Paulo', ['Jardim Aquarius', 'Vila Adyana', 'Centro', 'Urbanova', 'Jardim Esplanada']),
  c('Niterói', 'RJ', 'Rio de Janeiro', ['Icaraí', 'Ingá', 'Centro', 'São Francisco', 'Charitas', 'Santa Rosa']),
  c('Uberlândia', 'MG', 'Minas Gerais', ['Centro', 'Santa Mônica', 'Altamira', 'Morada da Colina', 'Tabajaras']),
  c('Joinville', 'SC', 'Santa Catarina', ['Centro', 'América', 'Atiradores', 'Glória', 'Anita Garibaldi']),
  c('Balneário Camboriú', 'SC', 'Santa Catarina', ['Centro', 'Barra Sul', 'Pioneiros', 'Praia dos Amores', 'Nações']),
  c('Londrina', 'PR', 'Paraná', ['Gleba Palhano', 'Centro', 'Higienópolis', 'Bela Suíça', 'Vila Fujita']),
  c('Maringá', 'PR', 'Paraná', ['Zona 7', 'Zona 1', 'Novo Centro', 'Zona 2', 'Jardim Novo Horizonte']),
  c('Foz do Iguaçu', 'PR', 'Paraná', ['Centro', 'Vila Yolanda', 'Jardim Central', 'Vila A', 'Jardim Polo Centro']),
  c('Caxias do Sul', 'RS', 'Rio Grande do Sul', ['Centro', 'São Pelegrino', 'Madureira', 'Exposição', 'Pio X']),
  c('Porto Velho', 'RO', 'Rondônia', ['Centro', 'Olaria', 'Embratel', 'Nossa Senhora das Graças']),
  c('Macapá', 'AP', 'Amapá', ['Centro', 'Trem', 'Santa Rita', 'Jesus de Nazaré']),
  c('Boa Vista', 'RR', 'Roraima', ['Centro', 'Aparecida', 'São Francisco', 'Canarinho']),
  c('Rio Branco', 'AC', 'Acre', ['Centro', 'Bosque', 'Jardim Europa', 'Estação Experimental']),
  c('Palmas', 'TO', 'Tocantins', ['Plano Diretor Sul', 'Plano Diretor Norte', 'Centro', 'Graciosa']),
];

export const CITY_BY_SLUG: Record<string, City> = Object.fromEntries(CITIES.map((x) => [x.slug, x]));

/** Tenta casar um texto livre ("Moema, São Paulo - SP") com uma cidade conhecida. */
export function matchCity(text: string): City | null {
  const norm = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const t = norm(text || '');
  if (!t) return null;
  let best: City | null = null;
  for (const city of CITIES) {
    const n = norm(city.name);
    if (t.includes(n)) {
      if (!best || n.length > norm(best.name).length) best = city;
    }
  }
  return best;
}
