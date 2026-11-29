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

// CORRIGIDO: Agora chama corretamente a função "comprimirImagemPesada"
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
            document.getElementById("modalImagem").src = imagemProcessada;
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
    const classeOcupado = npc.status === "OCUPADO
