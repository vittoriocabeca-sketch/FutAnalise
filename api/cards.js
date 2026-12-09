
export default async function handler(req, res) {
  const apiKey = process.env.API_FOOTBALL_KEY;
  const fixtureId = req.query.fixture;

  if (!apiKey) {
    return res.status(500).json({
      error: "Chave da API não configurada."
    });
  }

  if (!fixtureId || !/^\d+$/.test(fixtureId)) {
    return res.status(400).json({
      error: "ID da partida inválido."
    });
  }

  const headers = {
    "x-apisports-key": apiKey
  };

  async function consultar(url) {
    const resposta = await fetch(url, { headers });
    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error("Erro ao consultar estatísticas da API.");
    }

    return dados;
  }

  function somarCartoes(intervalos) {
    if (!intervalos) return null;

    const valores = Object.values(intervalos)
      .map(item => item?.total)
      .filter(valor => valor !== null && valor !== undefined);

    if (!valores.length) return null;

    return valores.reduce((total, valor) => total + Number(valor), 0);
  }

  try {
    // Busca os dados da partida
    const fixtureData = await consultar(
      `https://v3.football.api-sports.io/fixtures?id=${fixtureId}`
    );

    const partida = fixtureData.response?.[0];

    if (!partida) {
      return res.status(404).json({
        error: "Partida não encontrada."
      });
    }

    const league = partida.league.id;
    const season = partida.league.season;

    const times = [
      partida.teams.home,
      partida.teams.away
    ];

    const resultados = [];

    for (const time of times) {
      const dados = await consultar(
        `https://v3.football.api-sports.io/teams/statistics?league=${league}&season=${season}&team=${time.id}`
      );

      const stats = dados.response;

      if (!stats) {
        resultados.push({
          time: time.name,
          disponivel: false
        });
        continue;
      }

      const amarelos = somarCartoes(stats.cards?.yellow);
      const vermelhos = somarCartoes(stats.cards?.red);
      const jogos = Number(stats.fixtures?.played?.total || 0);

      resultados.push({
        time: time.name,
        disponivel: jogos > 0 && amarelos !== null,
        jogos: jogos,
        amarelos: amarelos,
        vermelhos: vermelhos,
        mediaAmarelos: jogos > 0 && amarelos !== null
          ? Number((amarelos / jogos).toFixed(2))
          : null,
        mediaVermelhos: jogos > 0 && vermelhos !== null
          ? Number((vermelhos / jogos).toFixed(2))
          : null
      });
    }

    const completos = resultados.filter(t => t.disponivel);

    return res.status(200).json({
      partida: {
        casa: times[0].name,
        fora: times[1].name,
        campeonato: partida.league.name
      },
      estatisticas: resultados,
      analise: {
        disponivel: completos.length === 2,
        mediaAmarelosSomada: completos.length === 2
          ? Number(completos.reduce(
              (soma, t) => soma + t.mediaAmarelos, 0
            ).toFixed(2))
          : null,
        recomendacao: "SEM ENTRADA AUTOMÁTICA",
        observacao: "Médias históricas dos times na competição. Não representam uma previsão garantida de cartões nesta partida."
      }
    });

  } catch (error) {
    return res.status(500).json({
      error: error.message || "Erro ao buscar cartões."
    });
  }
}
  
