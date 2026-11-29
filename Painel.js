const FIREBASE_DB_URL = "https://equipef-be9bc-default-rtdb.firebaseio.com";
const FOTO_PADRAO = "https://via.placeholder.com/300";

// Liste aqui os arquivos de imagem que estão dentro da pasta do seu projeto
const IMAGENS_NPC_PROJETO = [
    { rotulo: "Padrão", caminho: "https://via.placeholder.com/300" },
    { rotulo: "Alan e homura", caminho: "Alan e homura.png" },
    { rotulo: "Carmen", caminho: "Carmen.png" },
    { rotulo: "Charlotte", caminho: "Charlotte.png" },
    { rotulo: "Cristina", caminho: "Cristina.png" },
    { rotulo: "Dante e emily", caminho: "Dante e emily.png" },
    { rotulo: "Ivan", caminho: "Ivan.png" },
    { rotulo: "Lysabdre", caminho: "Lysabdre.png" },
    { rotulo: "Profeta", caminho: "Profeta.png" },
    { rotulo: "Trisal", caminho: "Trisal.png" },
    { rotulo: "Viktor", caminho: "Viktor.png" },
    { rotulo: "az", caminho: "az.png" },
    { rotulo: "cliff", caminho: "cliff.png" },
    { rotulo: "huayin", caminho: "huayin.png" },
    { rotulo: "tiagão", caminho: "tiagão.png" }
];

let dadosPainel = {
    cabecalho: "Cabeçalho",
    dias: "",
    hora: "",
    elite: [],
    especialistas: [],
    confianca: [],
    tasksPorNpc: {}
};

let perfisCache = {};
let npcAtualId = null;
let npcAtualCategoria = null;
let npcAtualIndex = null;
let fotoPerfilAtual = FOTO_PADRAO;

function converterParaArray(valor) {
    if (Array.isArray(valor)) return valor.filter(Boolean);
    if (valor && typeof valor === "object") {
        return Object.keys(valor)
            .sort((a, b) => Number(a) - Number(b))
            .map((chave) => valor[chave])
            .filter(Boolean);
    }
    return [];
}

function obterEmailLogado() {
    const email = sessionStorage.getItem("emailUsuario");
    return email && email.trim() ? email.trim().toLowerCase() : "admin@email.com";
}

function chavePerfilFirebase(email) {
    return String(email || "admin@email.com")
        .trim()
        .toLowerCase()
        .replace(/\./g, "_");
}

async function lerNoFirebase(caminho) {
    const resposta = await fetch(`${FIREBASE_DB_URL}/${caminho}.json?t=${Date.now()}`);
    if (!resposta.ok) {
        throw new Error(`Erro ao ler ${caminho}: ${resposta.status}`);
    }
    return await resposta.json();
}

async function escreverNoFirebase(caminho, dados) {
    const resposta = await fetch(`${FIREBASE_DB_URL}/${caminho}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados)
    });
    if (!resposta.ok) {
        throw new Error(`Erro ao guardar ${caminho}: ${resposta.status}`);
    }
    return await resposta.json();
}

function encontrarPerfilNoCache(email) {
    const chave = chavePerfilFirebase(email);
    if (perfisCache[chave]) return perfisCache[chave];

    const chaveMinuscula = chave.toLowerCase();
    for (const [k, v] of Object.entries(perfisCache || {})) {
        if (decodeURIComponent(k).toLowerCase() === chaveMinuscula) {
            return v;
        }
    }
    return {};
}

function carregarPerfilUsuario() {
    const email = obterEmailLogado();
    const meuPerfil = encontrarPerfilNoCache(email);

    fotoPerfilAtual = meuPerfil.foto || FOTO_PADRAO;
    document.getElementById("perfilFoto").src = fotoPerfilAtual;
    document.getElementById("perfilNome").value = meuPerfil.nome || "";
    document.getElementById("perfilSubnome").value = meuPerfil.subnome || "";
    document.getElementById("perfilTexto").value = meuPerfil.texto || "";
}

async function salvarPerfilUsuarioNaNuvem() {
    const email = obterEmailLogado();
    const chave = chavePerfilFirebase(email);

    const perfilAtualizado = {
        foto: fotoPerfilAtual,
        nome: document.getElementById("perfilNome").value,
        subnome: document.getElementById("perfilSubnome").value,
        texto: document.getElementById("perfilTexto").value
    };

    perfisCache[chave] = perfilAtualizado;
    localStorage.setItem("perfisUsuarios", JSON.stringify(perfisCache));
    await escreverNoFirebase(`perfisUsuarios/${chave}`, perfilAtualizado);
}

// Mantido exclusivamente para a foto de perfil do usuário
function comprimirImagemPesada(arquivo, callback, maxLadoInicial = 1920, qualidadeInicial = 0.78) {
    const leitor = new FileReader();
    leitor.onload = function (evento) {
        const img = new Image();
        img.onload = function () {
            let maxLado = maxLadoInicial;
            let qualidade = qualidadeInicial;
            let resultado = "";

            const usarJpeg = arquivo.type !== "image/png" || arquivo.size > 1500000;
            const tipoSaida = usarJpeg ? "image/jpeg" : "image/png";

            for (let tentativa = 0; tentativa < 5; tentativa++) {
                let { width, height } = img;

                if (width > maxLado || height > maxLado) {
                    if (width >= height) {
                        height = Math.round((height * maxLado) / width);
                        width = maxLado;
                    } else {
                        width = Math.round((width * maxLado) / height);
                        height = maxLado;
                    }
                }

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");
                ctx.clearRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);

                resultado = tipoSaida === "image/png"
                    ? canvas.toDataURL("image/png")
                    : canvas.toDataURL("image/jpeg", qualidade);

                if (resultado.length <= 1800000) {
                    break;
                }

                maxLado = Math.round(maxLado * 0.75);
                qualidade = Math.max(0.45, Number((qualidade - 0.12).toFixed(2)));
            }

            callback(resultado);
        };
        img.src = evento.target.result;
    };
    leitor.readAsDataURL(arquivo);
}

function escolherImagemDoPc(callback) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";

    input.onchange = function (e) {
        const arquivo = e.target.files[0];
        if (!arquivo) return;
        comprimirImagemPesada(arquivo, callback, 1920, 0.78);
    };

    input.click();
}

function trocarFotoPerfil() {
    escolherImagemDoPc(function (imagemProcessada) {
        fotoPerfilAtual = imagemProcessada;
        document.getElementById("perfilFoto").src = imagemProcessada;
    });
}

function normalizarLista(lista) {
    return converterParaArray(lista).map(normalizarNpc);
}

function aplicarDadosPainel(parsed) {
    if (!parsed) return;
    dadosPainel = {
        cabecalho: parsed.cabecalho ?? "Cabeçalho",
        dias: parsed.dias ?? "",
        hora: parsed.hora ?? "",
        elite: normalizarLista(parsed.elite),
        especialistas: normalizarLista(parsed.especialistas),
        confianca: normalizarLista(parsed.confianca),
        tasksPorNpc: parsed.tasksPorNpc && typeof parsed.tasksPorNpc === "object" ? parsed.tasksPorNpc : {}
    };

    const elCabecalho = document.getElementById("cabecalho");
    if (elCabecalho) {
        elCabecalho.value = dadosPainel.cabecalho;
    }

    document.getElementById("dias").value = dadosPainel.dias;
    document.getElementById("hora").value = dadosPainel.hora;
}

window.onload = async function () {
    const salvoLocal = localStorage.getItem("painelCompleto");
    if (salvoLocal) {
        aplicarDadosPainel(JSON.parse(salvoLocal));
    }

    const perfisLocal = localStorage.getItem("perfisUsuarios");
    if (perfisLocal) {
        perfisCache = JSON.parse(perfisLocal);
    }

    carregarPerfilUsuario();
    renderizarListas();

    try {
        const [painelNuvem, perfisNuvem] = await Promise.all([
            lerNoFirebase("painelCompleto"),
            lerNoFirebase("perfisUsuarios")
        ]);

        if (painelNuvem) {
            aplicarDadosPainel(painelNuvem);
            localStorage.setItem("painelCompleto", JSON.stringify(dadosPainel));
        }

        if (perfisNuvem && typeof perfisNuvem === "object") {
            perfisCache = perfisNuvem;
            localStorage.setItem("perfisUsuarios", JSON.stringify(perfisCache));
        }

        carregarPerfilUsuario();
        renderizarListas();
    } catch (erro) {
        console.error("[FIREBASE] Falha ao carregar dados:", erro);
    }
};

function normalizarNpc(npc) {
    const imagemBase = npc.foto || FOTO_PADRAO;
    return {
        ...npc,
        icone: npc.icone || imagemBase,
        fotoPainel: npc.fotoPainel || imagemBase
    };
}

function gerarId() {
    return "npc_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
}

function obterNpcAtivo() {
    if (!npcAtualCategoria || npcAtualIndex === null) return null;
    const lista = dadosPainel[npcAtualCategoria];
    return Array.isArray(lista) ? lista[npcAtualIndex] || null : null;
}

function popularSelectImagensNpc(valorAtual) {
    const select = document.getElementById("selectImagemNpc");
    if (!select) return;

    select.innerHTML = "";

    const opcoes = [...IMAGENS_NPC_PROJETO];
    if (valorAtual && !opcoes.some((item) => item.caminho === valorAtual)) {
        opcoes.unshift({ rotulo: `Atual (${valorAtual})`, caminho: valorAtual });
    }

    opcoes.forEach((item) => {
        const option = document.createElement("option");
        option.value = item.caminho;
        option.textContent = item.rotulo;
        if (item.caminho === valorAtual) {
            option.selected = true;
        }
        select.appendChild(option);
    });
}

function selecionarImagemNpcDoProjeto(caminhoEscolhido) {
    const imgModal = document.getElementById("modalImagem");
    if (imgModal) {
        imgModal.src = caminhoEscolhido;
    }

    const npc = obterNpcAtivo();
    if (npc) {
        npc.icone = caminhoEscolhido;
        npc.foto = caminhoEscolhido;
        npc.fotoPainel = caminhoEscolhido;
        renderizarListas();
    }
}

function atualizarImagemNpcNoCard(categoria, index, caminhoEscolhido) {
    const npc = dadosPainel[categoria]?.[index];
    if (!npc) return;

    npc.icone = caminhoEscolhido;
    npc.foto = caminhoEscolhido;
    npc.fotoPainel = caminhoEscolhido;

    if (npcAtualId && npc.id === npcAtualId) {
        const imgModal = document.getElementById("modalImagem");
        if (imgModal) imgModal.src = caminhoEscolhido;
        popularSelectImagensNpc(caminhoEscolhido);
    }

    renderizarListas();
}

function criarSelectMiniNpc(npc, categoria, index) {
    const imagemAtual = npc.fotoPainel || npc.foto || npc.icone || FOTO_PADRAO;
    const opcoes = [...IMAGENS_NPC_PROJETO];
    if (imagemAtual && !opcoes.some((item) => item.caminho === imagemAtual)) {
        opcoes.unshift({ rotulo: `Atual (${imagemAtual})`, caminho: imagemAtual });
    }

    const optionsHtml = opcoes.map((item) => {
        const selected = item.caminho === imagemAtual ? "selected" : "";
        return `<option value="${escaparAspas(item.caminho)}" ${selected}>${escaparAspas(item.rotulo)}</option>`;
    }).join("");

    return `
        <select class="campo" onchange="atualizarImagemNpcNoCard('${categoria}', ${index}, this.value)">
            ${optionsHtml}
        </select>
    `;
}

function adicionarElite() {
    const imgPadrao = IMAGENS_NPC_PROJETO[0]?.caminho || FOTO_PADRAO;
    dadosPainel.elite.push({
        id: gerarId(),
        nome: "",
        tipo: "",
        status: "LIVRE",
        icone: imgPadrao,
        foto: imgPadrao,
        fotoPainel: imgPadrao
    });
    renderizarListas();
}

function adicionarEspecialista() {
    const imgPadrao = IMAGENS_NPC_PROJETO[0]?.caminho || FOTO_PADRAO;
    dadosPainel.especialistas.push({
        id: gerarId(),
        nome: "",
        tipo: "",
        status: "LIVRE",
        icone: imgPadrao,
        foto: imgPadrao,
        fotoPainel: imgPadrao
    });
    renderizarListas();
}

function adicionarConfianca() {
    const imgPadrao = IMAGENS_NPC_PROJETO[0]?.caminho || FOTO_PADRAO;
    dadosPainel.confianca.push({
        id: gerarId(),
        nome: "",
        blocos: 5,
        icone: imgPadrao,
        foto: imgPadrao,
        fotoPainel: imgPadrao
    });
    renderizarListas();
}

function renderizarListas() {
    const divElite = document.getElementById("listaElite");
    divElite.innerHTML = "";
    dadosPainel.elite.forEach((npc, index) => {
        divElite.innerHTML += criarCardAgente(npc, "elite", index);
    });

    const divEsp = document.getElementById("listaEspecialistas");
    divEsp.innerHTML = "";
    dadosPainel.especialistas.forEach((npc, index) => {
        divEsp.innerHTML += criarCardAgente(npc, "especialistas", index);
    });

    const divConf = document.getElementById("listaConfianca");
    divConf.innerHTML = "";
    dadosPainel.confianca.forEach((npc, index) => {
        divConf.innerHTML += criarCardConfianca(npc, index);
    });
}

function criarCardAgente(npc, categoria, index) {
    const classeOcupado = npc.status === "OCUPADO" ? "ocupado" : "";
    const imgAtual = npc.icone || npc.foto || npc.fotoPainel || FOTO_PADRAO;

    return `
        <div class="agente-card ${classeOcupado}">
            <img src="${escaparAspas(imgAtual)}" class="npc-icon" alt="Icon">

            <div>
                ${criarSelectMiniNpc(npc, categoria, index)}

                <select class="campo" onchange="atualizarStatus('${categoria}', ${index}, this.value)">
                    <option value="LIVRE" ${npc.status === "LIVRE" ? "selected" : ""}>LIVRE</option>
                    <option value="OCUPADO" ${npc.status === "OCUPADO" ? "selected" : ""}>OCUPADO</option>
                </select>

                <input type="text" class="campo" placeholder="Nome" value="${escaparAspas(npc.nome)}"
                    oninput="atualizarCampoNpc('${categoria}', ${index}, 'nome', this.value)">

                <input type="text" class="campo" placeholder="Tipo de agente" value="${escaparAspas(npc.tipo)}"
                    oninput="atualizarCampoNpc('${categoria}', ${index}, 'tipo', this.value)">
            </div>

            <button type="button" onclick="abrirModalNpc('${npc.id}', '${categoria}', ${index})">👁️</button>
            <button type="button" onclick="removerNpc('${categoria}', ${index})">✕</button>
        </div>
    `;
}

function criarCardConfianca(npc, index) {
    const qtdBlocos = Math.max(0, Math.min(10, Number(npc.blocos) || 0));
    const imgAtual = npc.icone || npc.foto || npc.fotoPainel || FOTO_PADRAO;
    let blocosHtml = "";
    for (let i = 0; i < qtdBlocos; i++) {
        blocosHtml += `<div class="bloco"></div>`;
    }

    return `
        <div class="agente-card">
            <img src="${escaparAspas(imgAtual)}" class="npc-icon" alt="Icon">

            <div>
                ${criarSelectMiniNpc(npc, "confianca", index)}

                <input type="text" class="campo" placeholder="Nome" value="${escaparAspas(npc.nome)}"
                    oninput="atualizarCampoNpc('confianca', ${index}, 'nome', this.value)">

                <div class="vida-container">
                    <button type="button" onclick="alterarBlocosConfianca(${index}, -1)">-</button>
                    <div class="confianca">${blocosHtml}</div>
                    <button type="button" onclick="alterarBlocosConfianca(${index}, 1)">+</button>
                </div>
            </div>

            <button type="button" onclick="abrirModalNpc('${npc.id}', 'confianca', ${index})">👁️</button>
            <button type="button" onclick="removerNpc('confianca', ${index})">✕</button>
        </div>
    `;
}

function atualizarStatus(categoria, index, novoStatus) {
    dadosPainel[categoria][index].status = novoStatus;
    renderizarListas();
}

function atualizarCampoNpc(categoria, index, campo, valor) {
    dadosPainel[categoria][index][campo] = valor;
}

function alterarBlocosConfianca(index, delta) {
    const atual = Number(dadosPainel.confianca[index].blocos) || 0;
    dadosPainel.confianca[index].blocos = Math.max(0, Math.min(10, atual + delta));
    renderizarListas();
}

function removerNpc(categoria, index) {
    const npc = dadosPainel[categoria][index];
    if (npc && dadosPainel.tasksPorNpc[npc.id]) {
        delete dadosPainel.tasksPorNpc[npc.id];
    }
    dadosPainel[categoria].splice(index, 1);
    renderizarListas();
}

function abrirModalNpc(id, categoria, index) {
    npcAtualId = id;
    npcAtualCategoria = categoria;
    npcAtualIndex = index;

    const npc = dadosPainel[categoria][index];
    const imagemAtual = npc.fotoPainel || npc.foto || npc.icone || FOTO_PADRAO;

    document.getElementById("modalNome").innerText = npc.nome || "NPC Sem Nome";

    const imgModal = document.getElementById("modalImagem");
    imgModal.src = imagemAtual;

    popularSelectImagensNpc(imagemAtual);

    if (!dadosPainel.tasksPorNpc[npcAtualId]) {
        dadosPainel.tasksPorNpc[npcAtualId] = [];
    }

    renderizarTasksNpc();
    document.getElementById("modalNpc").style.display = "flex";
}

function fecharModal() {
    salvarTasksNpc();
    document.getElementById("modalNpc").style.display = "none";
    npcAtualId = null;
    npcAtualCategoria = null;
    npcAtualIndex = null;
}

function adicionarTaskNpc() {
    if (!npcAtualId) return;
    salvarTasksNpc();

    dadosPainel.tasksPorNpc[npcAtualId].push({
        texto: "",
        concluido: false,
        dias: 1
    });

    renderizarTasksNpc();
}

function renderizarTasksNpc() {
    const container = document.getElementById("listaTasksNpc");
    container.innerHTML = "";

    const tasks = converterParaArray(dadosPainel.tasksPorNpc[npcAtualId]);

    tasks.forEach((task, i) => {
        container.innerHTML += `
            <div class="task-npc">
                <textarea onchange="atualizarTask(${i}, 'texto', this.value)">${task.texto || ""}</textarea>

                <div class="task-footer">
                    <label>
                        <input type="checkbox" ${task.concluido ? "checked" : ""}
                            onchange="atualizarTask(${i}, 'concluido', this.checked)">
                        CONCLUÍDO
                    </label>

                    <div>
                        <input type="number" class="campo" min="0" value="${task.dias ?? 1}"
                            onchange="atualizarTask(${i}, 'dias', this.value)">
                        <span>DIAS PRA CONCLUIR</span>
                    </div>

                    <button type="button" onclick="removerTaskNpc(${i})">✕</button>
                </div>
            </div>
        `;
    });
}

function atualizarTask(index, campo, valor) {
    if (!npcAtualId) return;
    dadosPainel.tasksPorNpc[npcAtualId][index][campo] = valor;
}

function removerTaskNpc(index) {
    if (!npcAtualId) return;
    dadosPainel.tasksPorNpc[npcAtualId].splice(index, 1);
    renderizarTasksNpc();
}

function salvarTasksNpc() {
    if (!npcAtualId) return;
    const container = document.getElementById("listaTasksNpc");
    const cards = container.querySelectorAll(".task-npc");
    const tasksAtualizadas = [];

    cards.forEach((card) => {
        const texto = card.querySelector("textarea")?.value ?? "";
        const concluido = card.querySelector('input[type="checkbox"]')?.checked ?? false;
        const dias = card.querySelector('input[type="number"]')?.value ?? 1;
        tasksAtualizadas.push({ texto, concluido, dias });
    });

    dadosPainel.tasksPorNpc[npcAtualId] = tasksAtualizadas;
}

async function salvarTudo() {
    salvarTasksNpc();

    const elCabecalho = document.getElementById("cabecalho");
    if (elCabecalho) {
        dadosPainel.cabecalho = elCabecalho.value;
    }

    dadosPainel.hora = document.getElementById("hora").value;
    dadosPainel.dias = document.getElementById("dias").value;

    try {
        localStorage.setItem("painelCompleto", JSON.stringify(dadosPainel));
        await Promise.all([
            escreverNoFirebase("painelCompleto", dadosPainel),
            salvarPerfilUsuarioNaNuvem()
        ]);
        alert("Painel e perfil salvos na nuvem!");
    } catch (e) {
        console.error(e);
        alert("Erro ao guardar na nuvem. Se usaste uma imagem muito grande, tenta uma menor.");
    }
}

function escaparAspas(str) {
    return String(str || "").replace(/"/g, "&quot;");
}
