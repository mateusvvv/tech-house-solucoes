// Importação do Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, serverTimestamp, doc, runTransaction, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Configuração do Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDG2EXRQN7PYRF7xqnVskyD8dp-HFVFqH4",
  authDomain: "tech-house-solucoes.firebaseapp.com",
  projectId: "tech-house-solucoes",
  storageBucket: "tech-house-solucoes.firebasestorage.app",
  messagingSenderId: "159742555539",
  appId: "1:159742555539:web:8a8bc0da4f2a05506b2466",
  measurementId: "G-VVXTKC887K"
};

// Inicialização
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence);

const moedaBR = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
});

// Atualização Automática de Totais da OS pública
const vPecasInput = document.getElementById("vPecas");
const vMaoObraInput = document.getElementById("vMaoObra");
const totalTxt = document.getElementById("totalTxt");
const adminItens = document.getElementById("adminItens");
const adminTotalTxt = document.getElementById("adminTotalTxt");
let osEmEdicaoId = null;
let osEmEdicaoNumero = null;
let historicoCache = [];

function atualizarTotal() {
    const p = parseFloat(vPecasInput.value) || 0;
    const m = parseFloat(vMaoObraInput.value) || 0;
    const total = p + m;
    totalTxt.innerText = moedaBR.format(total);
    return total;
}

vPecasInput.addEventListener("input", atualizarTotal);
vMaoObraInput.addEventListener("input", atualizarTotal);

// Controle do Menu
const menuBtn = document.getElementById("menuBtn");
const navLinks = document.getElementById("navLinks");

menuBtn.addEventListener("click", () => {
    const aberto = navLinks.classList.toggle("active");
    menuBtn.setAttribute("aria-expanded", String(aberto));
});

document.addEventListener("click", (event) => {
    if (!event.target.closest(".menu-container")) {
        navLinks.classList.remove("active");
        menuBtn.setAttribute("aria-expanded", "false");
    }
});

// Fechar menu ao clicar em qualquer link
document.querySelectorAll(".nav-links a").forEach(link => {
    link.addEventListener("click", (event) => {
        const destino = link.getAttribute("href");

        if (destino && destino.startsWith("#")) {
            event.preventDefault();
            mostrarSite();
            document.querySelector(destino)?.scrollIntoView({ behavior: "smooth" });
        }

        navLinks.classList.remove("active");
        menuBtn.setAttribute("aria-expanded", "false");
    });
});

function formatarData(data) {
    if (!data) return "";
    const [ano, mes, dia] = data.split("-");
    return dia && mes && ano ? `${dia}/${mes}/${ano}` : data;
}

function limparNomeArquivo(valor) {
    return valor.trim().replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_");
}

function formatarNumeroOS(numero) {
    return String(numero || 0).padStart(4, "0");
}

function escapeHTML(valor = "") {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function gerarPDF(dados) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    let y = 0;

    doc.setFillColor(0, 86, 179);
    doc.rect(0, 0, 210, 40, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("TECHHOUSE SOLUÇÕES", 105, 25, { align: "center" });

    doc.setTextColor(50, 50, 50);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Ordem de Serviço gerada em: ${new Date().toLocaleDateString("pt-BR")}`, 200, 48, { align: "right" });

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`O.S: ${formatarNumeroOS(dados.numero)}`, 20, 50);

    y = 62;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("INFORMAÇÕES DO CLIENTE", 20, y);
    doc.setFont("helvetica", "normal");
    y += 10;
    doc.text(`Cliente: ${dados.cliente}`, 20, y);
    y += 7;
    doc.text(`Data do Serviço: ${formatarData(dados.data)}`, 20, y);
    y += 7;
    doc.text(`Contato: ${dados.contato || "Não informado"}`, 20, y);
    y += 8;
    doc.line(20, y, 190, y);

    y += 12;
    doc.setFont("helvetica", "bold");
    doc.text("DESCRIÇÃO DOS SERVIÇOS", 20, y);
    doc.setFont("helvetica", "normal");
    y += 10;
    const splitDesc = doc.splitTextToSize(dados.descricao || "Nenhuma descrição fornecida.", 170);
    doc.text(splitDesc, 20, y);
    y += splitDesc.length * 6 + 10;

    if (y > 245) {
        doc.addPage();
        y = 24;
    }

    doc.setFont("helvetica", "bold");
    doc.text("ITENS E VALORES", 20, y);
    y += 8;
    doc.setFillColor(245, 245, 245);
    doc.rect(20, y, 170, 9, "F");
    doc.text("Item", 24, y + 6);
    doc.text("Valor", 185, y + 6, { align: "right" });
    y += 14;

    doc.setFont("helvetica", "normal");
    dados.itens.forEach(item => {
        if (y > 260) {
            doc.addPage();
            y = 24;
        }

        const linhasItem = doc.splitTextToSize(item.nome, 125);
        doc.text(linhasItem, 24, y);
        doc.text(moedaBR.format(item.valor), 185, y, { align: "right" });
        y += Math.max(linhasItem.length * 6, 8);
    });

    y += 4;
    if (y > 260) {
        doc.addPage();
        y = 24;
    }

    doc.line(20, y, 190, y);
    y += 12;
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`TOTAL FINAL: ${moedaBR.format(dados.total)}`, 185, y, { align: "right" });

    doc.save(`OS_${formatarNumeroOS(dados.numero)}_${limparNomeArquivo(dados.cliente)}.pdf`);
}

// Função principal para gerar PDF da área pública
async function gerarOS() {
    const pecas = parseFloat(vPecasInput.value) || 0;
    const maoObra = parseFloat(vMaoObraInput.value) || 0;
    const dados = {
        cliente: document.getElementById("cliente").value.trim(),
        data: document.getElementById("data").value,
        contato: document.getElementById("contato").value.trim(),
        descricao: document.getElementById("descricao").value.trim(),
        pecas,
        maoObra,
        itens: [
            { nome: "Peças/Materiais", valor: pecas },
            { nome: "Mão de Obra", valor: maoObra }
        ].filter(item => item.valor > 0),
        total: atualizarTotal(),
        origem: "site"
    };

    if (!dados.cliente || !dados.data) {
        alert("Por favor, preencha o nome do cliente e a data do serviço.");
        return;
    }

    if (dados.itens.length === 0) {
        dados.itens.push({ nome: "Serviço realizado", valor: 0 });
    }

    const dadosSalvos = await salvarNoHistorico(dados);
    gerarPDF(dadosSalvos || dados);
}

// --- Sistema Administrativo ---

function adicionarItemAdmin(nome = "", valor = "") {
    const item = document.createElement("div");
    item.className = "item-row";
    item.innerHTML = `
        <div class="input-group">
            <label>Item</label>
            <input type="text" class="admin-item-nome" placeholder="Ex: Troca de tomada" value="${escapeHTML(nome)}">
        </div>
        <div class="input-group">
            <label>Valor (R$)</label>
            <input type="number" class="admin-item-valor" value="${valor}" min="0" step="0.01">
        </div>
        <button type="button" class="btn-remove-item" title="Remover item" aria-label="Remover item">
            <i class="fas fa-trash"></i>
        </button>
    `;

    item.querySelector(".admin-item-valor").addEventListener("input", atualizarTotalAdmin);
    item.querySelector(".btn-remove-item").addEventListener("click", () => {
        item.remove();
        if (!adminItens.children.length) adicionarItemAdmin();
        atualizarTotalAdmin();
    });

    adminItens.appendChild(item);
    atualizarTotalAdmin();
}

function coletarItensAdmin() {
    return Array.from(adminItens.querySelectorAll(".item-row"))
        .map(row => {
            const nome = row.querySelector(".admin-item-nome").value.trim();
            const valor = parseFloat(row.querySelector(".admin-item-valor").value) || 0;
            return {
                nome: nome || "Item sem descrição",
                valor
            };
        })
        .filter(item => item.nome !== "Item sem descrição" || item.valor > 0);
}

function atualizarTotalAdmin() {
    const total = coletarItensAdmin().reduce((soma, item) => soma + item.valor, 0);
    adminTotalTxt.innerText = moedaBR.format(total);
    return total;
}

function preencherDataAtual() {
    const hoje = new Date().toISOString().slice(0, 10);
    const dataPublica = document.getElementById("data");
    const dataAdmin = document.getElementById("adminDataOs");

    if (dataPublica && !dataPublica.value) dataPublica.value = hoje;
    if (dataAdmin && !dataAdmin.value) dataAdmin.value = hoje;
}

async function gerarOSAdmin() {
    const dados = {
        cliente: document.getElementById("adminClienteOs").value.trim(),
        data: document.getElementById("adminDataOs").value,
        contato: document.getElementById("adminContatoOs").value.trim(),
        descricao: document.getElementById("adminDescricaoOs").value.trim(),
        itens: coletarItensAdmin(),
        total: atualizarTotalAdmin(),
        origem: "admin"
    };

    if (!dados.cliente || !dados.data) {
        alert("Preencha o cliente e a data da OS.");
        return;
    }

    if (dados.itens.length === 0) {
        alert("Adicione pelo menos um item com descrição ou valor.");
        return;
    }

    if (osEmEdicaoId) {
        const dadosAtualizados = {
            ...dados,
            numero: osEmEdicaoNumero,
            atualizadoEm: serverTimestamp()
        };

        await updateDoc(doc(db, "ordensServico", osEmEdicaoId), dadosAtualizados);
        gerarPDF(dadosAtualizados);
        osEmEdicaoId = null;
        osEmEdicaoNumero = null;
        document.querySelector("#adminOsForm .btn-submit").innerText = "Gerar OS em PDF";
    } else {
        const dadosSalvos = await salvarNoHistorico(dados);
        gerarPDF(dadosSalvos || dados);
    }

    document.getElementById("adminOsForm").reset();
    adminItens.innerHTML = "";
    adicionarItemAdmin();
    preencherDataAtual();
    await renderizarHistorico();
}

async function obterProximoNumeroOS() {
    const contadorRef = doc(db, "contadores", "ordensServico");

    return runTransaction(db, async transaction => {
        const contadorDoc = await transaction.get(contadorRef);
        const atual = contadorDoc.exists() ? Number(contadorDoc.data().ultimoNumero) || 0 : 0;
        const proximo = atual + 1;
        transaction.set(contadorRef, { ultimoNumero: proximo }, { merge: true });
        return proximo;
    });
}

async function salvarNoHistorico(dados) {
    try {
        const numero = await obterProximoNumeroOS();
        const dadosParaSalvar = {
            ...dados,
            numero,
            dataCriacao: serverTimestamp()
        };

        await addDoc(collection(db, "ordensServico"), {
            ...dadosParaSalvar
        });

        console.log("OS salva no Firebase com sucesso!");
        return dadosParaSalvar;
    } catch (e) {
        console.error("Erro ao salvar no Firebase: ", e);
        alert("O PDF foi gerado, mas houve erro ao salvar no histórico.");
        return null;
    }
}

function mostrarSite() {
    document.getElementById("home").style.display = "";
    document.getElementById("servicos").style.display = "";
    document.getElementById("galeria").style.display = "";
    document.getElementById("sistema").style.display = "";
    document.getElementById("admin-login").style.display = "none";
    document.getElementById("admin-dashboard").style.display = "none";
}

async function abrirAdmin() {
    navLinks.classList.remove("active");
    menuBtn.setAttribute("aria-expanded", "false");
    document.getElementById("home").style.display = "none";
    document.getElementById("servicos").style.display = "none";
    document.getElementById("galeria").style.display = "none";
    document.getElementById("sistema").style.display = "none";

    if (auth.currentUser) {
        document.getElementById("admin-login").style.display = "none";
        document.getElementById("admin-dashboard").style.display = "block";
        if (!adminItens.children.length) adicionarItemAdmin();
        await renderizarHistorico();
        return;
    }

    document.getElementById("admin-login").style.display = "block";
    document.getElementById("admin-dashboard").style.display = "none";
}

function fecharAdmin() {
    mostrarSite();
}

async function loginAdmin() {
    const email = document.getElementById("adminEmail").value.trim();
    const senha = document.getElementById("adminSenha").value;

    try {
        await setPersistence(auth, browserLocalPersistence);
        await signInWithEmailAndPassword(auth, email, senha);
        document.getElementById("admin-login").style.display = "none";
        document.getElementById("admin-dashboard").style.display = "block";
        if (!adminItens.children.length) adicionarItemAdmin();
        await renderizarHistorico();
    } catch (error) {
        alert("Erro no login: " + error.message);
    }
}

async function logoutAdmin() {
    await signOut(auth);
    fecharAdmin();
}

async function renderizarHistorico() {
    const container = document.getElementById("listaOS");
    container.innerHTML = '<p style="text-align:center;">Carregando histórico...</p>';

    if (!auth.currentUser) {
        container.innerHTML = '<p style="text-align:center; padding: 20px;">Faça login como administrador para ver o histórico.</p>';
        return;
    }

    try {
        const q = query(collection(db, "ordensServico"), orderBy("dataCriacao", "desc"));
        const querySnapshot = await getDocs(q);
        const historico = [];
        querySnapshot.forEach((documento) => {
            historico.push({
                id: documento.id,
                ...documento.data()
            });
        });
        historico.forEach((os, index) => {
            if (!os.numero) os.numero = historico.length - index;
        });
        historicoCache = historico;

        if (historico.length === 0) {
            container.innerHTML = '<p style="text-align:center; padding: 20px;">Nenhuma OS gerada ainda.</p>';
            return;
        }

        container.innerHTML = historico.map(os => {
            const itens = Array.isArray(os.itens) ? os.itens : [];
            const itensHTML = itens.length
                ? `<ul>${itens.map(item => `<li>${escapeHTML(item.nome)} - ${moedaBR.format(Number(item.valor) || 0)}</li>`).join("")}</ul>`
                : "";

            return `
                <div class="os-item">
                    <div class="os-item-top">
                        <div>
                            <strong>O.S: ${formatarNumeroOS(os.numero)} - ${escapeHTML(os.cliente)}</strong><br>
                            <small>Serviço em: ${escapeHTML(formatarData(os.data))} | Contato: ${escapeHTML(os.contato || "Não informado")}</small>
                            ${itensHTML}
                        </div>
                        <div class="os-item-total">${moedaBR.format(Number(os.total) || 0)}</div>
                    </div>
                    <div class="os-actions">
                        <button type="button" onclick="editarOS('${os.id}')" class="btn-history edit">
                            <i class="fas fa-pen"></i>
                            Editar
                        </button>
                        <button type="button" onclick="baixarPDFHistorico('${os.id}')" class="btn-history download">
                            <i class="fas fa-file-pdf"></i>
                            Baixar PDF
                        </button>
                        <button type="button" onclick="excluirOS('${os.id}')" class="btn-history delete">
                            <i class="fas fa-trash"></i>
                            Excluir
                        </button>
                    </div>
                </div>
            `;
        }).join("");
    } catch (error) {
        const mensagem = error.code === "permission-denied"
            ? "Permissão negada. Confira as regras do Firestore e o e-mail do admin."
            : `Erro ao carregar histórico: ${error.message}`;

        container.innerHTML = `<p style="text-align:center; padding: 20px;">${escapeHTML(mensagem)}</p>`;
        console.error("Erro ao carregar histórico: ", error);
    }
}

function encontrarOS(id) {
    return historicoCache.find(os => os.id === id);
}

function editarOS(id) {
    const os = encontrarOS(id);
    if (!os) {
        alert("OS não encontrada no histórico carregado.");
        return;
    }

    osEmEdicaoId = id;
    osEmEdicaoNumero = os.numero;

    document.getElementById("adminClienteOs").value = os.cliente || "";
    document.getElementById("adminDataOs").value = os.data || "";
    document.getElementById("adminContatoOs").value = os.contato || "";
    document.getElementById("adminDescricaoOs").value = os.descricao || "";

    adminItens.innerHTML = "";
    const itens = Array.isArray(os.itens) && os.itens.length ? os.itens : [{ nome: "", valor: "" }];
    itens.forEach(item => adicionarItemAdmin(item.nome || "", Number(item.valor) || ""));

    document.querySelector("#adminOsForm .btn-submit").innerText = `Salvar O.S ${formatarNumeroOS(os.numero)}`;
    document.getElementById("adminOsForm").scrollIntoView({ behavior: "smooth", block: "start" });
}

function baixarPDFHistorico(id) {
    const os = encontrarOS(id);
    if (!os) {
        alert("OS não encontrada no histórico carregado.");
        return;
    }

    gerarPDF(os);
}

async function excluirOS(id) {
    const os = encontrarOS(id);
    const numero = os ? formatarNumeroOS(os.numero) : "";
    const confirmar = confirm(`Deseja excluir a O.S ${numero}? Essa ação não pode ser desfeita.`);

    if (!confirmar) return;

    try {
        await deleteDoc(doc(db, "ordensServico", id));
        if (osEmEdicaoId === id) {
            osEmEdicaoId = null;
            osEmEdicaoNumero = null;
            document.getElementById("adminOsForm").reset();
            adminItens.innerHTML = "";
            adicionarItemAdmin();
            preencherDataAtual();
            document.querySelector("#adminOsForm .btn-submit").innerText = "Gerar OS em PDF";
        }
        await renderizarHistorico();
    } catch (error) {
        alert("Erro ao excluir OS: " + error.message);
        console.error("Erro ao excluir OS: ", error);
    }
}

onAuthStateChanged(auth, user => {
    const loginVisivel = document.getElementById("admin-login").style.display === "block";
    const dashboardVisivel = document.getElementById("admin-dashboard").style.display === "block";

    if (user && loginVisivel) {
        document.getElementById("admin-login").style.display = "none";
        document.getElementById("admin-dashboard").style.display = "block";
        if (!adminItens.children.length) adicionarItemAdmin();
        renderizarHistorico();
        return;
    }

    if (user && dashboardVisivel) {
        renderizarHistorico();
    }
});

adicionarItemAdmin();
preencherDataAtual();

// Expor funções ao escopo global (necessário por causa do type="module")
window.abrirAdmin = abrirAdmin;
window.fecharAdmin = fecharAdmin;
window.loginAdmin = loginAdmin;
window.logoutAdmin = logoutAdmin;
window.gerarOS = gerarOS;
window.gerarOSAdmin = gerarOSAdmin;
window.adicionarItemAdmin = adicionarItemAdmin;
window.atualizarTotal = atualizarTotal;
window.editarOS = editarOS;
window.baixarPDFHistorico = baixarPDFHistorico;
window.excluirOS = excluirOS;
