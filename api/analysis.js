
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

  try {
    const response = await fetch(
      `https://v3.football.api-sports.io/predictions?fixture=${fixtureId}`,
      {
        headers: {
          "x-apisports-key": apiKey
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: "A API não conseguiu gerar a previsão.",
        details: data.errors
      });
    }

    if (!data.response || data.response.length === 0) {
      return res.status(404).json({
        error: "Não existem previsões disponíveis para esta partida."
      });
    }

    return res.status(200).json(data.response[0]);

  } catch (error) {
    return res.status(500).json({
      error: "Erro ao consultar as previsões."
    });
  }
                                }
      
