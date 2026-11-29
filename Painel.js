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

function comprimirImagemPorPxEQualidade(arquivo, callback) {
    const leitor = new FileReader();
    leitor.onload = function (evento) {
        const img = new Image();
        img.onload = function () {
            const etapas = [
                { maxPx: 1600, qualidade: 0.75, formato: "image/jpeg" },
                { maxPx: 1280, qualidade: 0.70, formato: "image/jpeg" },
                { maxPx: 1024, qualidade: 0.65, formato: "image/jpeg" },
                { maxPx: 800,  qualidade: 0.60, formato: "image/jpeg" }
            ];

            if (arquivo.type === "image/png" && arquivo.size <= 900000) {
                etapas.unshift({ maxPx: 1280, qualidade: 0.85, formato: "image/png" });
            }

            let resultadoFinal = "";

            for (const etapa of etapas) {
                let { width, height } = img;

                if (width > etapa.maxPx || height > etapa.maxPx) {
                    if (width >= height) {
                        height = Math.round((height * etapa.maxPx) / width);
                        width = etapa.maxPx;
                    } else {
                        width = Math.round((width * etapa.maxPx) / height);
                        height = etapa.maxPx;
                    }
                }

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);

                resultadoFinal = etapa.formato === "image/png"
                    ? canvas.toDataURL("image/png")
                    : canvas.toDataURL("image/jpeg", etapa.qualidade);

                if (resultadoFinal.length <= 1200000) {
                    break;
                }
            }

            callback(resultadoFinal);
        };
        img.onerror = function () {
            console.error("Não foi possível ler a imagem selecionada.");
            callback(FOTO_PADRAO);
        };
        img.src = evento.target.result;
    };
    leitor.onerror = function () {
        console.error("Erro ao ler o arquivo do computador.");
        callback(FOTO_PADRAO);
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
        comprimirImagemPorPxEQualidade(arquivo, callback);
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

        console
