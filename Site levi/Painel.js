let dadosPainel = {
    cabecalho: "Cabeçalho",
    dias: "",
    hora: "",
    elite: [],
    especialistas: [],
    confianca: [],
    tasksPorNpc: {}
};

let npcAtualId = null;
let npcAtualCategoria = null;
let npcAtualIndex = null;
const FOTO_PADRAO = "https://via.placeholder.com/300";
let fotoPerfilAtual = FOTO_PADRAO;

function obterEmailLogado() {
    return sessionStorage.getItem("emailUsuario") || "admin@email.com";
}

function carregarPerfilUsuario() {
    const email = obterEmailLogado();
    const perfis = JSON.parse(localStorage.getItem("perfisUsuarios") || "{}");
    const meuPerfil = perfis[email] || {};

    fotoPerfilAtual = meuPerfil.foto || FOTO_PADRAO;
    document.getElementById("perfilFoto").src = fotoPerfilAtual;
    document.getElementById("perfilNome").value = meuPerfil.nome || "";
    document.getElementById("perfilSubnome").value = meuPerfil.subnome || "";
    document.getElementById("perfilTexto").value = meuPerfil.texto || "";
}

function salvarPerfilUsuario() {
    const email = obterEmailLogado();
    const perfis = JSON.parse(localStorage.getItem("perfisUsuarios") || "{}");

    perfis[email] = {
        foto: fotoPerfilAtual,
        nome: document.getElementById("perfilNome").value,
        subnome: document.getElementById("perfilSubnome").value,
        texto: document.getElementById("perfilTexto").value
    };

    localStorage.setItem("perfisUsuarios", JSON.stringify(perfis));
}

function trocarFotoPerfil() {
    escolherImagemDoPc(function (base64Imagem) {
        fotoPerfilAtual = base64Imagem;
        document.getElementById("perfilFoto").src = base64Imagem;
    });
}

window.onload = function () {
    const salvo = localStorage.getItem("painelCompleto");
    if (salvo) {
        const parsed = JSON.parse(salvo);
        dadosPainel = {
            cabecalho: parsed.cabecalho ?? "Cabeçalho",
            dias: parsed.dias ?? "",
            hora: parsed.hora ?? "",
            elite: Array.isArray(parsed.elite) ? parsed.elite.map(normalizarNpc) : [],
            especialistas: Array.isArray(parsed.especialistas) ? parsed.especialistas.map(normalizarNpc) : [],
            confianca: Array.isArray(parsed.confianca) ? parsed.confianca.map(normalizarNpc) : [],
            tasksPorNpc: parsed.tasksPorNpc || {}
        };
    }

    const elCabecalho = document.getElementById("cabecalho");
    if (elCabecalho) {
        elCabecalho.value = dadosPainel.cabecalho;
    }

    document.getElementById("dias").value = dadosPainel.dias;
    document.getElementById("hora").value = dadosPainel.hora;

    carregarPerfilUsuario();
    renderizarListas();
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

function escolherImagemDoPc(callback) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";

    input.onchange = function (e) {
        const arquivo = e.target.files[0];
        if (!arquivo) return;

        const leitor = new FileReader();
        leitor.onload = function (evento) {
            callback(evento.target.result);
        };
        leitor.readAsDataURL(arquivo);
    };

    input.click();
}

function trocarIconeNpc(categoria, index) {
    escolherImagemDoPc(function (base64Imagem) {
        dadosPainel[categoria][index].icone = base64Imagem;
        renderizarListas();
    });
}

function trocarFotoPainelNpc(categoria, index) {
    escolherImagemDoPc(function (base64Imagem) {
        dadosPainel[categoria][index].fotoPainel = base64Imagem;
        if (npcAtualId && dadosPainel[categoria][index].id === npcAtualId) {
            document.getElementById("modalImagem").src = base64Imagem;
        }
    });
}

function adicionarElite() {
    dadosPainel.elite.push({
        id: gerarId(),
        nome: "",
        tipo: "",
        status: "LIVRE",
        icone: FOTO_PADRAO,
        fotoPainel: FOTO_PADRAO
    });
    renderizarListas();
}

function adicionarEspecialista() {
    dadosPainel.especialistas.push({
        id: gerarId(),
        nome: "",
        tipo: "",
        status: "LIVRE",
        icone: FOTO_PADRAO,
        fotoPainel: FOTO_PADRAO
    });
    renderizarListas();
}

function adicionarConfianca() {
    dadosPainel.confianca.push({
        id: gerarId(),
        nome: "",
        blocos: 5,
        icone: FOTO_PADRAO,
        fotoPainel: FOTO_PADRAO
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

    return `
        <div class="agente-card ${classeOcupado}">
            <img src="${npc.icone || FOTO_PADRAO}" class="npc-icon" alt="Icon"
                onclick="trocarIconeNpc('${categoria}', ${index})">

            <div>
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
    let blocosHtml = "";
    for (let i = 0; i < qtdBlocos; i++) {
        blocosHtml += `<div class="bloco"></div>`;
    }

    return `
        <div class="agente-card">
            <img src="${npc.icone || FOTO_PADRAO}" class="npc-icon" alt="Icon"
                onclick="trocarIconeNpc('confianca', ${index})">

            <div>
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

    document.getElementById("modalNome").innerText = npc.nome || "NPC Sem Nome";

    const imgModal = document.getElementById("modalImagem");
    imgModal.src = npc.fotoPainel || FOTO_PADRAO;

    imgModal.onclick = function () {
        trocarFotoPainelNpc(npcAtualCategoria, npcAtualIndex);
    };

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

    const tasks = dadosPainel.tasksPorNpc[npcAtualId] || [];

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
function salvarTudo() {
    salvarTasksNpc();

    const elCabecalho = document.getElementById("cabecalho");
    if (elCabecalho) {
        dadosPainel.cabecalho = elCabecalho.value;
    }

    dadosPainel.hora = document.getElementById("hora").value;
    dadosPainel.dias = document.getElementById("dias").value;

    try {
        localStorage.setItem("painelCompleto", JSON.stringify(dadosPainel));
        salvarPerfilUsuario();
        alert("Painel e perfil salvos!");
    } catch (e) {
        alert("Imagem muito grande para salvar no navegador. Tente usar uma imagem menor.");
    }
}

function escaparAspas(str) {
    return String(str || "").replace(/"/g, "&quot;");
}