const FIREBASE_DB_URL = "https://equipef-be9bc-default-rtdb.firebaseio.com";
const FOTO_PADRAO = "https://via.placeholder.com/300";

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
    const elFoto = document.getElementById("perfilFoto");
    if (elFoto) elFoto.src = fotoPerfilAtual;

    const elNome = document.getElementById("perfilNome");
    if (elNome) elNome.value = meuPerfil.nome || "";

    const elSub = document.getElementById("perfilSubnome");
    if (elSub) elSub.value = meuPerfil.subnome || "";

    const elTexto = document.getElementById("perfilTexto");
    if (elTexto) elTexto.value = meuPerfil.texto || "";
}

async function salvarPerfilUsuarioNaNuvem() {
    const email = obterEmailLogado();
    const chave = chavePerfilFirebase(email);

    const perfilAtualizado = {
        foto: fotoPerfilAtual,
        nome: document.getElementById("perfilNome")?.value || "",
        subnome: document.getElementById("perfilSubnome")?.value || "",
        texto: document.getElementById("perfilTexto")?.value || ""
    };

    perfisCache[chave] = perfilAtualizado;
    localStorage.setItem("perfisUsuarios", JSON.stringify(perfisCache));
    await escreverNoFirebase(`perfisUsuarios/${chave}`, perfilAtualizado);
}

// FUNÇÃO SEGURA E DIRETA DE UPLOAD DE IMAGEM DO PC
function escolherImagemDoPc(callback) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";

    input.onchange = function (e) {
        const arquivo = e.target.files[0];
        if (!arquivo) return;

        const leitor = new FileReader();
        leitor.onload = function (evento) {
            const img = new Image();
            img.onload = function () {
                const canvas = document.createElement("canvas");
                let width = img.width;
                let height = img.height;
                const maxLado = 1200;

                if (width > maxLado || height > maxLado) {
                    if (width >= height) {
                        height = Math.round((height * maxLado) / width);
                        width = maxLado;
                    } else {
                        width = Math.round((width * maxLado) / height);
                        height = maxLado;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);

                const base64Otimizado = canvas.toDataURL("image/jpeg", 0.75);
                callback(base64Otimizado);
            };
            img.src = evento.target.result;
        };
        leitor.readAsDataURL(arquivo);
    };

    input.click();
}

function trocarFotoPerfil() {
    escolherImagemDoPc(function (imagemProcessada) {
        fotoPerfilAtual = imagemProcessada;
        const elFoto = document.getElementById("perfilFoto");
        if (elFoto) elFoto.src = imagemProcessada;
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

    const elDias = document.getElementById("dias");
    if (elDias) elDias.value = dadosPainel.dias;

    const elHora = document.getElementById("hora");
    if (elHora) elHora.value = dadosPainel.hora;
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

function trocarIconeNpc(categoria, index) {
    escolherImagemDoPc(function (imagemProcessada) {
        dadosPainel[categoria][index].icone = imagemProcessada;
        renderizarListas();
    });
}

function trocarFotoPainelNpc(categoria, index) {
    escolherImagemDoPc(function (imagemProcessada) {
        dadosPainel[categoria][index].fotoPainel = imagemProcessada;
        if (npcAtualId && dadosPainel[categoria][index].id === npcAtualId) {
            const imgModal = document.getElementById("modalImagem");
            if (imgModal) imgModal.src = imagemProcessada;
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
    if (divElite) {
        divElite.innerHTML = "";
        dadosPainel.elite.forEach((npc, index) => {
            divElite.innerHTML += criarCardAgente(npc, "elite", index);
        });
    }

    const divEsp = document.getElementById("listaEspecialistas");
    if (divEsp) {
        divEsp.innerHTML = "";
        dadosPainel.especialistas.forEach((npc, index) => {
            divEsp.innerHTML += criarCardAgente(npc, "especialistas", index);
        });
    }

    const divConf = document.getElementById("listaConfianca");
    if (divConf) {
        divConf.innerHTML = "";
        dadosPainel.confianca.forEach((npc, index) => {
            divConf.innerHTML += criarCardConfianca(npc, index);
        });
    }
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
    const elModalNome = document.getElementById("modalNome");
    if (elModalNome) elModalNome.innerText = npc.nome || "NPC Sem Nome";

    const imgModal = document.getElementById("modalImagem");
    if (imgModal) {
        imgModal.src = npc.fotoPainel || FOTO_PADRAO;
        imgModal.onclick = function () {
            trocarFotoPainelNpc(npcAtualCategoria, npcAtualIndex);
        };
    }

    if (!dadosPainel.tasksPorNpc[npcAtualId]) {
        dadosPainel.tasksPorNpc[npcAtualId] = [];
    }

    renderizarTasksNpc();
    const elModal = document.getElementById("modalNpc");
    if (elModal) elModal.style.display = "flex";
}

function fecharModal() {
    salvarTasksNpc();
    const elModal = document.getElementById("modalNpc");
    if (elModal) elModal.style.display = "none";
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
    if (!container) return;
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
    if (!container) return;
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

    dadosPainel.hora = document.getElementById("hora")?.value || "";
    dadosPainel.dias = document.getElementById("dias")?.value || "";

    try {
        localStorage.setItem("painelCompleto", JSON.stringify(dadosPainel));
        await Promise.all([
            escreverNoFirebase("painelCompleto", dadosPainel),
            salvarPerfilUsuarioNaNuvem()
        ]);
        alert("Painel e perfil salvos na nuvem!");
    } catch (e) {
        console.error(e);
        alert("Erro ao guardar na nuvem. A imagem pode ser muito pesada.");
    }
}

function escaparAspas(str) {
    return String(str || "").replace(/"/g, "&quot;");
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
            const img = new Image();

            img.onload = function () {
                const canvas = document.createElement("canvas");

                let width = img.width;
                let height = img.height;

                const LIMITE = 2000; // PX

                if (width > LIMITE || height > LIMITE) {
                    if (width > height) {
                        height = Math.round(height * (LIMITE / width));
                        width = LIMITE;
                    } else {
                        width = Math.round(width * (LIMITE / height));
                        height = LIMITE;
                    }
                }

                canvas.width = width;
                canvas.height = height;

                canvas
                    .getContext("2d")
                    .drawImage(img, 0, 0, width, height);

                callback(
                    canvas.toDataURL("image/jpeg", 0.85)
                );
            };

            img.src = evento.target.result;
        };

        leitor.readAsDataURL(arquivo);
    };

    input.click();
}
