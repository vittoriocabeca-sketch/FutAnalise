
export default async function handler(req, res) {
  const apiKey = process.env.API_FOOTBALL_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "Chave da API não configurada."
    });
  }

  try {
    // Data de hoje no horário de Brasília
    const partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());

    const data = Object.fromEntries(
      partes.map(p => [p.type, p.value])
    );

    const hoje = `${data.year}-${data.month}-${data.day}`;

    // Busca os jogos do dia
    const resposta = await fetch(
      `https://v3.football.api-sports.io/fixtures?date=${hoje}`,
      { headers: { "x-apisports-key": apiKey } }
    );

    const jogosData = await resposta.json();

    if (!resposta.ok) {
      return res.status(resposta.status).json({
        error: "Erro ao buscar jogos."
      });
    }

    const jogos = (jogosData.response || [])
      .filter(j => j.fixture.status.short === "NS")
      .slice(0, 9);

    const ranking = [];

    // Consulta previsões sem ultrapassar 9 consultas adicionais
    for (const jogo of jogos) {
      try {
        const r = await fetch(
          `https://v3.football.api-sports.io/predictions?fixture=${jogo.fixture.id}`,
          { headers: { "x-apisports-key": apiKey } }
        );

        if (!r.ok) continue;

        const d = await r.json();
        const previsao = d.response?.[0]?.predictions;

        if (!previsao) continue;

        const percent = previsao.percent || {};

        const valores = [
          percent.home,
          percent.draw,
          percent.away
        ].map(v => parseFloat(String(v || "").replace("%", "")))
         .filter(v => Number.isFinite(v));

        if (!valores.length) continue;

        const nota = Math.max(...valores);

        ranking.push({
          fixture: jogo.fixture.id,
          campeonato: jogo.league.name,
          casa: jogo.teams.home.name,
          fora: jogo.teams.away.name,
          horario: jogo.fixture.date,
          nota: Math.round(nota),
          previsao: previsao.advice || "Sem conselho disponível",
          percentuais: percent
        });

      } catch (erro) {
        // Continua com os outros jogos
      }
    }

    ranking.sort((a, b) => b.nota - a.nota);

    return res.status(200).json({
      data: hoje,
      total: ranking.length,
      criterio: "Maior percentual de favoritismo informado pela API",
      ranking: ranking.slice(0, 10)
    });

  } catch (erro) {
    return res.status(500).json({
      error: "Erro ao montar o ranking."
    });
  }
      }
      
