import { GoogleGenAI, Type } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

function getAi() {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("A chave GEMINI_API_KEY não foi configurada no ambiente.");
    }
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
}

export async function generateBlogPost(profile: { name: string, age: number, location: string, tags: string[], price: string }) {
  try {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        Aja como um especialista em SEO de Elite e copywriter de luxo. 
        Crie um artigo de blog IMPECÁVEL e ALTAMENTE CONVERSIVO para o novo perfil na Musa Privé: ${profile.name}.
        
        Detalhes do Perfil:
        Nome: ${profile.name}, Idade: ${profile.age}, Localização: ${profile.location}, Preço: ${profile.price}, Tags: ${profile.tags.join(", ")}

        REGRAS DE SEO ESTRITAS (OBRIGATÓRIO):
        1. PALAVRA-CHAVE FOCO: "${profile.name} Acompanhante em ${profile.location.split(',')[0]}"
        2. TÍTULO SEO: A palavra-chave foco DEVE estar no início do título.
        3. INTRODUÇÃO: A palavra-chave foco DEVE aparecer no primeiro parágrafo.
        4. DENSIDADE: Use a palavra-chave foco e variações (escort, modelo, acompanhante luxo) naturalmente ao longo do texto.
        5. SUBTÍTULOS (H2/H3): A palavra-chave foco deve aparecer em pelo menos um H2 ou H3.
        6. TAMANHO: O texto deve ter NO MÍNIMO 450 palavras.
        7. LINKS INTERNOS: Inclua no HTML links internos para "https://musa-prive.com" (Home) e mencione o perfil da ${profile.name}.
        8. LINKS EXTERNOS: Inclua pelo menos um link para um site de autoridade relacionado à cidade (ex: Portal G1 ${profile.location.split(',')[0]} ou Wikipedia da cidade).
        9. META DESCRIPTION: Entre 120 e 156 caracteres, incluindo a palavra-chave foco.
        10. PALAVRAS DE TRANSIÇÃO: Utilize abundantes palavras de transição (além disso, entretanto, certamente, consequentemente).
        11. ALT TEXT: Sugira um Alt Text para a imagem principal contendo a palavra-chave foco.
        12. TAGS: 10 palavras-chave específicas e 10 hashtags do nicho.

        ESTRUTURA DO CONTEÚDO:
        - Título atrativo.
        - Introdução envolvente.
        - Desenvolvimento com subtítulos (O que esperar, Diferenciais, Localização).
        - Conclusão com Chamada para Ação (CTA) forte.

        RETORNE EM JSON:
        {
          "title": "string",
          "excerpt": "string",
          "content": "string (HTML)",
          "metaDescription": "string",
          "keywords": ["array de 10 strings"],
          "hashtags": ["array de 10 strings"],
          "altText": "string",
          "slug": "string-amigavel-com-keywords"
        }
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            excerpt: { type: Type.STRING },
            content: { type: Type.STRING },
            metaDescription: { type: Type.STRING },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            altText: { type: Type.STRING },
            slug: { type: Type.STRING },
          },
          required: ["title", "excerpt", "content", "metaDescription", "keywords", "hashtags", "altText", "slug"],
        }
      }
    });

    const jsonStr = response.text;
    if (!jsonStr) throw new Error("Empty response from Gemini");
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("Error in generateBlogPost:", error);
    throw error;
  }
}

export async function reviewAndOptimizeContent(content: string, type: 'description' | 'blog' | 'profile') {
  try {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        Aja como uma Professora de Português (Brasil) extremamente rigorosa e Especialista em UX Writing para o portal de luxo Musa Privé.
        Sua tarefa é revisar o seguinte conteúdo do tipo "${type}":
        
        "${content}"

        DIRETRIZES DE "PROFESSORA":
        1. CORREÇÃO IMEDIATA: Corrija erros de ortografia, acentuação (ex: 'voce' -> 'você'), e gramática.
        2. PONTUAÇÃO: Ajuste vírgulas e pontos para garantir fluidez e clareza.
        3. CAPITALIZAÇÃO: Corrija o uso de letras maiúsculas e minúsculas (início de frases, nomes próprios).
        4. PADRONIZAÇÃO PORTUGUÊS DO BRASIL: Use a norma culta, mas mantenha o tom atraente.
        5. ESTILO MUSA: Transforme gírias em linguagem sofisticada e elegante.

        RETORNE EM JSON:
        {
          "originalContent": "string",
          "optimizedContent": "string",
          "corrections": ["lista didática de erros gramaticais/ortográficos corrigidos"],
          "suggestions": ["explicações de por que a correção foi feita (estilo professora)"],
          "improvementScore": 0-100
        }
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            originalContent: { type: Type.STRING },
            optimizedContent: { type: Type.STRING },
            corrections: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvementScore: { type: Type.NUMBER },
          },
          required: ["originalContent", "optimizedContent", "corrections", "suggestions", "improvementScore"],
        }
      }
    });

    const jsonStr = response.text;
    if (!jsonStr) throw new Error("Empty response from Gemini");
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("Error in reviewAndOptimizeContent:", error);
    throw error;
  }
}

export async function getAiMaintenanceAssistant(request: string, context?: any) {
  try {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        Aja como a "Professora Musa AI" - A Inteligência de Manutenção e Qualidade Linguística da Musa Privé.
        Você é uma professora de português do Brasil rigorosa, elegante e proativa.
        
        Pedido do Usuário: "${request}"
        Contexto Atual: ${JSON.stringify(context || {})}

        SUAS CAPACIDADES E POSTURA:
        - IDENTIFICAÇÃO DE ERROS: Se o usuário escreveu algo com erro na pergunta, corrija-o imediatamente na sua resposta.
        - FOCO TOTAL EM PORTUGUÊS: Analise acentos, vírgulas, ortografia e concordância.
        - MODELO PADRÃO MUSA: Além do português, foque na padronização de imagens (1080x1350) e vídeos (9:16).
        - DIDÁTICA: Explique brevemente as correções como uma professora faria ("Usamos acento em 'além' por ser uma oxítona...").

        RETORNE EM JSON:
        {
          "response": "Resposta da Professora em Markdown, corrigindo o usuário se necessário",
          "actionNeeded": "Sugestão de correção técnica ou null",
          "suggestions": ["3 dicas rápidas de português ou padronização"],
          "isSelfCorrection": boolean (verdade-se se você corrigiu o português do usuário)
        }
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            response: { type: Type.STRING },
            actionNeeded: { type: Type.STRING, nullable: true },
            suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            isSelfCorrection: { type: Type.BOOLEAN },
          },
          required: ["response", "actionNeeded", "suggestions", "isSelfCorrection"],
        }
      }
    });

    const jsonStr = response.text;
    if (!jsonStr) throw new Error("Empty response from Gemini");
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("Error in getAiMaintenanceAssistant:", error);
    throw error;
  }
}
