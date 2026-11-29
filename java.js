const CODIGO_ADMIN_CORRETO = "ADMIN2026";

const usuarios = [

    {
        email: "admin@email.com",
        senha: "123456",
        tipo: "admin"
    },

    {
        email: "elohim2211666@Ordo.com",
        senha: "Enomedepatre",
        tipo: "usuario"
    },

    {
        email: "lucca.veneficus@Ordo.com",
        senha: "L0v3H0mur424@",
        tipo: "usuario"
    },

    {
        email: "V3nomSn4ke@Ordo.com",
        senha: "Vinho&Cigarro",
        tipo: "usuario"
    },

    {
        email: "Bubblepink@Ordo.com",
        senha: "PirulitosSaudáveis",
        tipo: "usuario"
    },

    {
        email: "eduardo@Ordo.com",
        senha: "cristiangostoso",
        tipo: "usuario"
    },

    {
        email: "Melinamartini@Ordo.com",
        senha: "tesaonaigreja",
        tipo: "usuario"
    }

];

function atualizarCampoCodigoAdmin() {
    const emailDigitado = document.getElementById("email").value.trim().toLowerCase();
    const campoCodigo = document.getElementById("codigoAdmin");

    const contaAdmin = usuarios.find(
        u => u.email.toLowerCase() === emailDigitado && u.tipo === "admin"
    );

    if (contaAdmin) {
        campoCodigo.style.display = "block";
    } else {
        campoCodigo.style.display = "none";
        campoCodigo.value = "";
    }
}

function entrar() {

    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;
    const codigoAdmin = document.getElementById("codigoAdmin").value.trim();
    const erroEl = document.getElementById("erro");

    erroEl.textContent = "";

    const usuario = usuarios.find(
        usuario =>
        usuario.email.toLowerCase() === email.toLowerCase() &&
        usuario.senha === senha
    );

    if (!usuario) {

        erroEl.textContent = "E-mail ou senha incorretos";

        return;
    }

    if (usuario.tipo === "admin") {

        document.getElementById("codigoAdmin").style.display = "block";

        if (!codigoAdmin) {
            erroEl.textContent = "Digite o código de confirmação do admin";
            return;
        }

        if (codigoAdmin !== CODIGO_ADMIN_CORRETO) {
            erroEl.textContent = "Código de confirmação do admin inválido";
            return;
        }
    }

    salvarLogin();

    sessionStorage.setItem(
        "tipoUsuario",
        usuario.tipo
    );

    sessionStorage.setItem(
        "emailUsuario",
        usuario.email
    );

    if (usuario.tipo === "admin") {

        window.location.href =
            "PainelAdmin.html";

    } else {

        window.location.href =
            "EquipeF.html";
    }
}

window.onload = function(){

    const lembrar =
        https://console.firebase.google.com/project/equipef-be9bc/database/equipef-be9bc-default-rtdb/data/~2F?hl=pt-br.getItem("lembrar");

    const email =
        https://console.firebase.google.com/project/equipef-be9bc/database/equipef-be9bc-default-rtdb/data/~2F?hl=pt-br.getItem("email");

    if(
        lembrar === "true" &&
        email
    ){

        document.getElementById("email").value =
            email;

        document.getElementById("lembrar").checked =
            true;
    }

    atualizarCampoCodigoAdmin();
};

document.getElementById("email").addEventListener("input", atualizarCampoCodigoAdmin);

document.addEventListener("keydown", function(event){

    if(event.key === "Enter"){

        entrar();
    }
});

function salvarLogin(){

    const lembrar =
        document.getElementById("lembrar");

    const email =
        document.getElementById("email");

    if(lembrar.checked){

        https://console.firebase.google.com/project/equipef-be9bc/database/equipef-be9bc-default-rtdb/data/~2F?hl=pt-br.setItem(
            "lembrar",
            "true"
        );

        https://console.firebase.google.com/project/equipef-be9bc/database/equipef-be9bc-default-rtdb/data/~2F?hl=pt-br.setItem(
            "email",
            email.value.trim()
        );

    }else{

        https://console.firebase.google.com/project/equipef-be9bc/database/equipef-be9bc-default-rtdb/data/~2F?hl=pt-br.removeItem(
            "lembrar"
        );

        https://console.firebase.google.com/project/equipef-be9bc/database/equipef-be9bc-default-rtdb/data/~2F?hl=pt-br.removeItem(
            "email"
        );
    }
}
