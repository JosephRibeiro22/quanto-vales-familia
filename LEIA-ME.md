# Quanto Vales? Multijogador Alfa

**Estado:** protótipo experimental com Firebase, não versão final nem produção. O layout é provisório, conforme acordado.

## Conteúdo
- `index.html` e `main.js`: aplicação Web com autenticação anónima, sala, participantes, leitor, pista, validação e pontos.
- `firebase-config.js`: preencher com os valores de configuração da aplicação Web do projeto `quantos-vales`.
- `firestore.rules`: regras **experimentais** para testes controlados.

## Como testar
1. Copiar os valores `apiKey` e `appId` da configuração Firebase para `firebase-config.js` (os restantes identificadores já correspondem ao projeto indicado).
2. Para teste local, servir a pasta por HTTP (por exemplo `python -m http.server 8000`) e abrir `http://localhost:8000`. Abertura direta por `file://` não funciona com módulos ES.
3. Na consola Firebase, em Firestore > Regras, instalar as regras experimentais **apenas para testes controlados**. Guardar cópia das regras atuais, que bloqueiam tudo.
4. Publicar os ficheiros estáticos num alojamento HTTPS para testar com iPhone; abrir o URL em dois dispositivos. Adicionar `domínio` a Authentication > Settings > Authorized domains se necessário.
5. Usar nomes fictícios. Após o teste, restaurar `allow read, write: if false;` até revisão de segurança.

## Limitações conhecidas
- A biblioteca tem só seis exemplos, **não adaptados à idade nem ao nível**; não usar para avaliar a qualidade das perguntas.
- O leitor é o jogador seguinte na ordem; ainda falta distribuição equilibrada independente.
- A criação de salas usa código aleatório sem reserva transacional e pode colidir.
- Não há mecanismos anti-abuso, limpeza de salas, reconexão fiável, cancelamento, desempate ou fim manual do modo livre.
- As regras restringem a leitura do segredo ao leitor na API cliente, mas **não impedem manipulações por participantes maliciosos**: leitor pode criar uma pergunta arbitrária, alterar estado ou pontuação dentro dos limites. Precisamos de operações autoritativas no servidor ou validação transacional rigorosa antes de publicação pública.
- O GitHub Pages público expõe o código, não o segredo Firestore se as regras estiverem corretas.

**Não publicar para utilização familiar real antes de revisão de segurança e testes.**
