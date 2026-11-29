# Nocturne II · Última Frequência

Santa Íria ficou sem rádio depois do surto. Lia ouviu uma voz no canal de emergência e precisa de alguém que atravesse o centro, recupere uma peça e religue a antena. Jogo de sobrevivência em terceira pessoa para um jogador, com teclado e mouse. A interface está em português.

## Jogar no computador

1. Extraia todo o ZIP para uma pasta.
2. No Windows, com Python 3 instalado, abra **Jogar_no_Windows.bat**. O jogo abre no navegador. Deixe a janela do servidor aberta enquanto joga.
3. Em qualquer sistema com Python 3, também é possível abrir um terminal na pasta de `index.html` e executar `python iniciar.py` (ou `python3 iniciar.py`).
4. O endereço local é **http://127.0.0.1:8840/**. Use o mesmo navegador e endereço para retomar sua partida.

O projeto já inclui o Three.js, os modelos, os clipes, a fonte e os arquivos da interface. O servidor local funciona sem internet. Use um navegador com WebGL habilitado. A abertura direta do HTML pelo explorador de arquivos usa o protocolo local, que restringe o carregamento dos módulos.

## Primeira saída

Converse com Lia pressionando **E**. O armário junto à fogueira guarda uma pistola e células. Recolha o conteúdo, selecione a pistola e pressione **R** antes do primeiro disparo. O losango dourado indica a direção e a distância do objetivo. Os disparos atraem infectados que estiverem por perto.

O abrigo, a oficina, o mercado e a estação de rádio compõem a missão principal. Íris, na borda do parque, tem uma segunda missão. Depois da transmissão, o mundo continua aberto à exploração.

## Controles

| Comando | Ação |
| --- | --- |
| W, A, S, D | Andar em relação à câmera |
| Mouse | Girar a câmera |
| Shift | Alternar a corrida. O fôlego se recupera ao andar ou parar |
| Espaço | Pular a pé ou frear ao dirigir |
| Botão esquerdo | Golpear, disparar ou consumir o item selecionado |
| Botão direito pressionado | Mirar com pistola ou carabina |
| 1 a 9 ou roda do mouse | Selecionar um espaço da hotbar |
| E | Conversar, abrir portas e caixas, operar o rádio, entrar ou sair de veículos |
| R | Recarregar com células da mochila |
| Tab | Abrir ou fechar a mochila |
| Esc | Pausar ou voltar |

Na mochila, clique no item e depois no destino para trocar dois espaços. A primeira fileira corresponde à hotbar. O botão **Equipar na hotbar** coloca um item da reserva em um espaço de acesso rápido. Itens de missão ficam protegidos contra descarte.

Os dois sedãs têm acelerador em W, ré em S e direção em A/D. A canoa segue o canal. Aproxime-se da margem para desembarcar. Um clique na cena recupera o controle do mouse quando o navegador o libera.

## Publicar no GitHub Pages

1. Envie o conteúdo extraído ao repositório. Mantenha `index.html`, `.nojekyll`, `style.css`, `js/`, `vendor/` e `assets/` na mesma raiz, com os nomes originais.
2. Em **Settings → Pages**, escolha **Deploy from a branch**, selecione a branch com os arquivos (por exemplo, `main`) e a pasta **/(root)**. Salve.
3. Quando a implantação terminar, abra **Visit site**. Os caminhos relativos permitem usar o jogo em um endereço de projeto, inclusive sob o nome do repositório.

O Python serve apenas para a execução local. O Pages entrega os arquivos estáticos. [Documentação do GitHub](https://docs.github.com/pt/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Conteúdo desta versão

- Três estabelecimentos com porta e interior, subúrbio residencial, parque em relevo, canal navegável e estação de rádio. Casas residenciais e prédios altos têm exteriores exploráveis.
- Três sobreviventes animados, com diálogos, orientação, troca de suprimentos e recompensas.
- Quatro grupos, com 3, 4, 3 e 3 infectados. Eles descansam, circulam, investigam ruídos, perseguem, atacam, reagem ao impacto e morrem. As barras aparecem a curta distância.
- Combate com punhos, remo, pistola e carabina. A arma usa o punho direito do esqueleto. O golpe aplica dano no momento de impacto. Disparos usam a linha de mira e as paredes bloqueiam o acerto.
- Dezoito espaços de inventário, seis caixas com conteúdo persistente, alimentos, curativos, células e objetos de missão.
- Efeitos e ambiente sintetizados com Web Audio. Volume geral, ambiente e efeitos têm controles próprios.
- Salvamento local automático a cada três segundos, nas interações, ao pausar e ao sair da página. A posição, vida, mochila, munição, missões, caixas, portas, veículos, sobreviventes e inimigos derrotados são gravados. O menu **Continuar** retoma uma partida viva. Começar uma nova partida sobre uma existente exige confirmação.

## Recursos dos arquivos enviados

| Pacote | Inventário e uso |
| --- | --- |
| Quaternius Ultimate Animated Character Pack | 52 arquivos glTF, incluindo personagens, animais e acessórios. Foram selecionados seis modelos com esqueleto de 23 juntas para a jogadora, os três NPCs e dois tipos de zumbi. |
| Kenney Hexagon Kit | 72 modelos GLB. Casas, torre e peças de relevo fazem parte da cidade e dos arredores. |
| Kenney Nature Kit | 329 modelos GLB. Árvores, arbustos, pedras, cerca, barraca, cama, fogueira, canoa e remo. |
| Kenney Blaster Kit 2.1 | 40 modelos GLB. Duas armas, célula de munição e caixas. |
| Kenney UI Pack Space Expansion | Barras, retículo, moldura e fonte Kenney Future Narrow. Os ícones de armas e munição usam as prévias originais do Blaster Kit. |

A canoa veio do Nature Kit. Os sedãs, a torre de transmissão e as fachadas comerciais foram modelados para Santa Íria. Os modelos selecionados foram convertidos para GLB com as cores de materiais e paletas gravadas nos vértices, para reduzir trocas de material. O catálogo de modelos e durações dos clipes está em `assets/catalog.json`. As licenças acompanham o projeto em `licenses/`.

### Animação

O `AnimationMixer` combina ações com transições curtas. Cada ator tem esqueleto independente, clonado com `SkeletonUtils.clone`. A locomoção usa **Idle**, **Walk**, **Run**, **Walk_Carry** e **Run_Carry**. O salto usa **Jump**. Soco e remo usam **Punch** e **SwordSlash**, acelerados e sincronizados ao golpe. O disparo usa **Shoot_OneHanded**. A mira aproveita a pose do braço desse clipe durante a locomoção. Dano e morte usam **RecieveHit** e **Death**. A entrada na canoa usa **SitDown**. **PickUp** cobre o manuseio de objetos e a recarga, porque o pacote não traz um clipe dedicado de recarregamento.

## Desempenho e organização

O mapa é dividido em setores de 32 unidades. A geometria de renderização de setores próximos é montada sob demanda e liberada ao sair do raio ativo. Os modelos-base ficam em cache. Objetos repetidos usam instâncias ou lotes por material. Setores distantes omitem detalhes pequenos e halos. Os zumbis distantes suspendem IA e animação. Colisões consultam uma grade espacial. Os traços de disparo são reutilizados. A simulação usa `THREE.Clock`, delta time e subpassos curtos.

Em **Configurações**, os perfis **Baixo**, **Médio** e **Alto** alteram distância, resolução e efeitos. Há ajuste manual, sombra de contato e contador de FPS. A taxa de quadros depende do equipamento e da resolução.

| Arquivo em js/ | Responsabilidade |
| --- | --- |
| main.js | Sessão, controles, movimento, interações, missões e loop |
| assets.js / actors.js | Cache, personagens, equipamento e animações |
| world.js / view.js | Terreno, setores, colisões, câmera, atmosfera e renderização |
| combat.js / ai.js | Armas, impacto, infecção e comportamento de NPCs |
| vehicles.js | Sedãs, canoa, direção, frenagem e embarque |
| state.js | Itens, configurações e persistência |
| ui.js / audio.js | Menus, HUD, inventário, diálogos, ambiente e sons |

## Verificação e limites

Testes automatizados em Chromium com WebGL e renderização por software carregaram o jogo em um subdiretório HTTP. O navegador carregou os recursos sem erros de JavaScript ou respostas HTTP de erro. Um percurso automatizado atravessou a cidade pelo sistema de movimento, abriu o mercado, obteve o fusível, voltou à oficina e chegou à tela de conclusão da torre. Outros testes usaram posições controladas para isolar as mecânicas.

Foram exercitados os menus, as configurações, o diálogo inicial, as duas missões, caminhada, corrida, salto, gravidade, relevo, colisão de porta, aproximação de câmera junto à parede, troca de setores, inventário, seleção por número e roda, mira, recarga, dano corpo a corpo e à distância, reação visual, morte, investigação de ruído, suspensão de inimigos distantes, entrada e saída dos veículos e restauração da partida após recarregar a página.

A validação cobre o formato estático e os caminhos relativos para o Pages. A publicação em uma conta GitHub e a medição da meta de 30–60 FPS em um notebook físico ficam para o ambiente de destino. A primeira versão foi desenhada para teclado e mouse. Os inimigos usam desvio local de obstáculos e os veículos usam física simplificada. A gravação é individual por navegador e endereço. Zumbis vivos reiniciam sua patrulha ao reabrir a sessão.
