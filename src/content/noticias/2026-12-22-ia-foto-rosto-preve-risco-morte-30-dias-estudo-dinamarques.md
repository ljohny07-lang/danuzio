---
titulo: "IA lê foto do rosto e prevê risco de morte em até 30 dias melhor que a triagem do hospital, diz estudo dinamarquês"
chamada: "IA prevê risco de morte em até 30 dias a partir de uma foto do rosto e supera a triagem, diz estudo dinamarquês"
chapeu: "HERLEV (DINAMARCA):"
linhaFina: "Modelo da Universidade de Copenhague foi treinado com 27.660 fotos de pacientes de emergência e foi 34% melhor que o escore padrão dos hospitais para prever morte precoce; os autores dizem que a tecnologia ainda não está pronta para uso clínico."
data: 2026-12-22T21:40:00-03:00
editoria: tecnologia
editorias: ["saude", "mundo", "atualidades"]
pais: "Dinamarca"
bandeira: "🇩🇰"
local: { nome: "Hospital de Herlev, Herlev (Dinamarca)", lat: 55.7304, lon: 12.4431 }
status: confirmado
breaking: false
imagem: "/imagens/ia-medico-paciente-idoso.jpg"
imagemCredito: "Imagem: Rhoda Baer/National Cancer Institute, médico com paciente idoso nos Estados Unidos, em arquivo de outubro de 2008 (foto ilustrativa)"
telegram: "https://t.me/profdanuzioneto/46255"
fontes:
  - nome: "Universidade de Copenhague: IA pode prever o risco de morte de um paciente apenas olhando uma fotografia"
    url: "https://www.ku.dk/news/all-news/ai-can-predict-a-patients-risk-of-death-simply-by-looking-at-a-photograph"
  - nome: "Nature Communications: fotografias faciais revelam risco de mortalidade além da triagem e dos escores clínicos, estudo publicado em 19 de novembro de 2026"
    url: "https://www.nature.com/articles/s41467-026-79581-8"
tags: ["inteligência artificial", "Dinamarca", "Universidade de Copenhague", "Hospital de Herlev", "Nature Communications", "saúde"]
---

Uma **única foto do rosto** de um paciente de emergência contém informação suficiente para estimar o **risco de ele morrer em até 30 dias**, e com desempenho melhor que o dos métodos que os hospitais usam hoje na triagem. É a conclusão de um estudo de pesquisadores da **Universidade de Copenhague**, publicado na revista **Nature Communications em 19 de novembro de 2026** e divulgado por Danuzio Neto nesta terça-feira (22).

O modelo de inteligência artificial foi treinado com **27.660 fotografias de celular** de pacientes atendidos em departamentos de emergência dinamarqueses, principalmente do **Hospital de Herlev**, perto de Copenhague. As fotos não foram tiradas para a pesquisa: a equipe do hospital fotografa os pacientes na admissão para **evitar troca de identidade** e aumentar a segurança.

Os pacientes tinham **idade mediana de 73 anos**, e **52% eram homens**. Os pesquisadores cruzaram as imagens com os registros nacionais de saúde da Dinamarca: **14.127 dos pacientes morreram** durante o período de acompanhamento.

## Melhor que a triagem e que os sinais vitais

A equipe pediu ao modelo que estimasse o risco de morte de cada paciente em **um dia, uma semana e um mês**, e comparou as previsões com o que de fato aconteceu. O resultado, medido pela AUC, uma nota que vai de 0,5, equivalente ao acaso, até 1, que seria a separação perfeita, foi o seguinte:

- **Morte em até 3 dias:** AUC de **0,80**;
- **Morte em até 30 dias:** AUC de **0,77**;
- o modelo superou, isoladamente, o **nível de triagem**, o **escore de alerta precoce (EWS, na sigla em inglês)**, os **sinais vitais**, os **exames de sangue** e a **idade estimada pelo rosto**.

O EWS combina frequência respiratória, frequência cardíaca, saturação de oxigênio, pressão arterial e nível de consciência em uma nota de 1 a 7. Segundo a universidade, o modelo foi **34% melhor que o EWS** para prever o risco de morte precoce.

> "Sabemos que médicos experientes muitas vezes conseguem dizer, só de olhar, se um paciente está gravemente doente. O interessante é que agora podemos usar um modelo de IA para quantificar muitos desses mesmos sinais com alto grau de precisão."
>
> Morten Scheibye-Knudsen, professor associado da Universidade de Copenhague e autor sênior do estudo

## Achou pacientes que o sistema atual não detecta

O achado que mais chamou a atenção dos autores foi um grupo de pacientes que os profissionais haviam classificado como de **baixo risco** pelo EWS. Dentro desse grupo, os pacientes colocados pelo modelo no quarto de maior risco pelo rosto tiveram **chance de morrer em 30 dias 13,39 vezes maior** que a dos pacientes de baixo risco nas duas medidas, em uma estatística chamada razão de chances.

E quem tinha EWS alto e também caiu no quarto de maior risco pela foto apresentou **risco de morte em 30 dias cerca de 30 vezes maior** que o dos pacientes de baixo risco.

> "O modelo parece capaz de identificar pacientes que os sistemas atuais não detectam. Isso poderia levar os profissionais de saúde a monitorar um paciente mais de perto ou a fazer exames adicionais."
>
> Indra Heckenbach, autor principal do estudo e ex-pesquisador de pós-doutorado da Universidade de Copenhague

## O que a IA enxerga no rosto

Os pesquisadores analisaram quais partes da imagem pesam na decisão do modelo. Ele se concentra principalmente nas **regiões centrais do rosto, ao redor dos olhos, do nariz e da boca**, e também avalia o **tom e o aspecto da pele**.

O modelo foi especialmente eficaz para captar sinais associados a **doença cardíaca**, **doença pulmonar obstrutiva crônica (DPOC)**, **diabetes** e **doença renal crônica**, além de indicadores gerais de **fragilidade** e de carga de doenças. Segundo Heckenbach, provavelmente não existe um único sinal: o modelo capta uma combinação de muitos sinais pequenos, difíceis de perceber isoladamente.

## Ainda não está pronto para o hospital

Os próprios autores fazem a ressalva central: a tecnologia **ainda não está pronta para uso em serviços de saúde**. Faltam estudos que confirmem os resultados na prática clínica e que expliquem exatamente quais características fisiológicas o modelo está medindo. A proposta é que ele sirva como **complemento**, nunca como substituto do julgamento de médicos e enfermeiros.

Há também um interesse comercial declarado no estudo. Heckenbach fundou uma empresa nos Estados Unidos que desenvolve modelos clínicos de IA para avaliação de riscos de saúde, e ele e Scheibye-Knudsen **registraram um pedido de patente provisória** relacionado a métodos de previsão de risco, conforme a declaração de conflitos de interesse publicada na Nature Communications.

No longo prazo, os pesquisadores veem uso potencial em **departamentos de emergência, telemedicina e serviços médicos fora do horário comercial**, já que, em princípio, a tecnologia poderia rodar em um celular comum e a foto leva segundos para ser tirada. Mas isso depende das validações que ainda não foram feitas.
