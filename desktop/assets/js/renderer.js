// PDV_WB_TechLand_Pro/desktop/assets/js/renderer.js
document.addEventListener('DOMContentLoaded', () => {
    const loginView = document.getElementById('login-view');
    const mainView = document.getElementById('main-view');
    const API_URL = 'http://127.0.0.1:5000';
    let currentUser = null;
    let valorEsperadoCaixa = 0;

    // --- FUNÇÕES AUXILIARES ---
    function formatarMoeda(valor) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
    }

    function showToast(message, type = 'success') {
        const toastContainer = document.getElementById('toast-container');
        if (!toastContainer) return;
        const toast = document.createElement('div');
        toast.className = `alert alert-${type} shadow-sm`;
        toast.textContent = message;
        Object.assign(toast.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: '2000',
            opacity: '1',
            transition: 'opacity 0.5s',
        });
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 500);
        }, 3000);
    }

    // --- LÓGICA DE LOGIN ---
    function renderLoginView() {
        loginView.innerHTML = `
            <div class="form-container">
                <h2 class="text-center">Acesso ao Sistema</h2>
                <div id="login-message" class="login-message-area" style="min-height: 50px;"></div>
                <form id="login-form" class="card" style="margin-top: 20px;">
                    <label for="matricula">Matrícula:</label>
                    <input type="text" id="matricula" name="matricula" placeholder="Sua matrícula" required autocomplete="off" />
                    <label for="senha">Senha:</label>
                    <input type="password" id="senha" name="senha" placeholder="Sua senha" required autocomplete="off" />
                    <button type="submit" class="btn btn-full-width">Entrar</button>
                </form>
            </div>
        `;
        document.getElementById('login-form').addEventListener('submit', handleLoginSubmit);
        document.getElementById('matricula').focus();
    }

    async function handleLoginSubmit(event) {
        event.preventDefault();
        const matricula = document.getElementById('matricula').value;
        const senha = document.getElementById('senha').value;
        const messageDiv = document.getElementById('login-message');
        messageDiv.innerHTML = '';

        try {
            // CORREÇÃO: Enviando como JSON e esperando JSON de volta.
            const response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({ 'matricula': matricula, 'senha': senha }),
                credentials: 'include', // Mantém a sessão
            });

            const data = await response.json();

            if (response.ok && data.success) {
                loginView.style.display = 'none';
                mainView.style.display = 'block';
                await checkCashierStatus(data.user);
            } else {
                throw new Error(data.message || 'Erro de autenticação.');
            }
        } catch (error) {
            messageDiv.innerHTML = `<div class="alert alert-danger">${error.message || 'Matrícula ou senha incorretas.'}</div>`;
        }
    }

    // --- LÓGICA DE CAIXA E INTERFACE ---
    async function checkCashierStatus(user) {
        currentUser = user;
        try {
            // CORREÇÃO: Adicionado 'Accept' para garantir resposta JSON em caso de erro 401
            const response = await fetch(`${API_URL}/api/caixa/status`, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                },
                credentials: 'include'
            });
            
            if (response.status === 401) {
                // Se a sessão expirou, volta para a tela de login
                mainView.style.display = 'none';
                loginView.style.display = 'block';
                renderLoginView();
                document.getElementById('login-message').innerHTML = `<div class="alert alert-warning">Sua sessão expirou. Por favor, faça login novamente.</div>`;
                return;
            }

            const data = await response.json();
            if (data.caixa_aberto) {
                await renderMainInterface();
            } else {
                renderAbrirCaixaView();
            }
        } catch (error) {
            mainView.innerHTML = `<div class="alert alert-danger">Erro ao verificar status do caixa. Verifique se o backend está rodando.</div>`;
        }
    }

    function renderAbrirCaixaView() {
        mainView.innerHTML = `
            <div class="form-container">
                <h2 class="text-center">Abrir Caixa</h2>
                <form id="form-abrir-caixa" class="card" style="margin-top: 20px;">
                    <label for="valor_abertura">Valor de Abertura (R$):</label>
                    <input type="number" step="0.01" id="valor_abertura" class="form-control" placeholder="Ex: 100.00" required>
                    <button type="submit" class="btn btn-full-width btn-success">Abrir Caixa</button>
                </form>
            </div>
        `;
        document.getElementById('form-abrir-caixa').addEventListener('submit', async (e) => {
            e.preventDefault();
            const valor = document.getElementById('valor_abertura').value;
            try {
                const response = await fetch(`${API_URL}/api/caixa/abrir`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ valor_abertura: valor }),
                    credentials: 'include'
                });
                const result = await response.json();
                if (result.success) {
                    showToast(result.message, 'success');
                    await renderMainInterface();
                } else {
                    showToast(result.message, 'danger');
                }
            } catch {
                showToast('Erro de comunicação ao abrir o caixa.', 'danger');
            }
        });
    }

    function atualizarCarrinhoDOM(data) {
        const carrinhoTbody = document.getElementById('carrinho-tbody');
        const areaFinalizacao = document.getElementById('area-finalizacao');
        const totalCarrinhoDisplay = document.getElementById('display-total-carrinho');
        if (!carrinhoTbody) return;
        carrinhoTbody.innerHTML = '';
        if (!data || !data.carrinho || data.carrinho.length === 0) {
            carrinhoTbody.innerHTML = `<tr><td colspan="5" class="carrinho-vazio">Carrinho vazio.</td></tr>`;
            if (areaFinalizacao) areaFinalizacao.style.display = 'none';
        } else {
            data.carrinho.forEach((item, index) => {
                const row = `
                    <tr>
                        <td>${item.nome}</td>
                        <td class="text-center">${item.quantidade}</td>
                        <td class="text-end">${formatarMoeda(item.preco)}</td>
                        <td class="text-end">${formatarMoeda(item.subtotal)}</td>
                        <td class="actions">
                            <button type="button" class="btn btn-sm btn-danger btn-remover-item" data-index="${index}">&times;</button>
                        </td>
                    </tr>`;
                carrinhoTbody.insertAdjacentHTML('beforeend', row);
            });
            if (areaFinalizacao) areaFinalizacao.style.display = 'block';
        }
        const total = data ? data.total_carrinho : 0;
        if (totalCarrinhoDisplay) {
            totalCarrinhoDisplay.textContent = `Total: ${formatarMoeda(total)}`;
            totalCarrinhoDisplay.setAttribute('data-valor', total);
        }
        calcularTroco();
    }

    function calcularTroco() {
        const totalCarrinho = parseFloat(document.getElementById('display-total-carrinho').getAttribute('data-valor')) || 0;
        const valorPago = parseFloat(document.getElementById('valor-pago').value) || 0;
        const displayTroco = document.getElementById('resumo-troco');
        const formaPagamento = document.getElementById('forma_pagamento').value;
        let troco = 0;
        if (formaPagamento === 'Dinheiro' && valorPago > 0 && valorPago >= totalCarrinho) {
            troco = valorPago - totalCarrinho;
        }
        displayTroco.textContent = `Troco: ${formatarMoeda(troco)}`;
    }
    
    async function handleAddItem(formData) {
        try {
            // CORREÇÃO: Não enviamos mais como FormData, e sim JSON
            const produtoId = formData.get('produto_id');
            const quantidade = formData.get('quantidade');
            
            const response = await fetch(`${API_URL}/vendas/add_item`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ produto_id: produtoId, quantidade: quantidade }),
                credentials: 'include'
            });
            const result = await response.json();
            if (result.success) {
                atualizarCarrinhoDOM(result.data);
                showToast(result.message, 'success');
            } else { showToast(result.message, 'danger'); }
        } catch { showToast('Erro de comunicação ao adicionar item.', 'danger'); }
    }

    async function handleRemoveItem(index) {
        try {
            const response = await fetch(`${API_URL}/vendas/remover_item/${index}`, {
                method: 'POST',
                headers: { 'Accept': 'application/json' },
                credentials: 'include'
            });
            const result = await response.json();
            if (result.success) {
                atualizarCarrinhoDOM(result.data);
                showToast(result.message, 'info');
            } else { showToast(result.message, 'danger'); }
        } catch { showToast('Erro de comunicação ao remover item.', 'danger'); }
    }
    
    async function handleFinalizarVenda(e) {
        e.preventDefault();
        const data = {
            cliente_id: document.getElementById('cliente_id').value,
            forma_pagamento: document.getElementById('forma_pagamento').value,
            valor_pago: document.getElementById('valor-pago').value
        };
        try {
            const response = await fetch(`${API_URL}/vendas/finalizar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify(data),
                credentials: 'include'
            });
            const result = await response.json();
            if (result.success) {
                showToast(result.message, 'success');
                if (window.electronAPI && result.venda_id) {
                    window.electronAPI.printReceipt({ url: `${API_URL}/vendas/cupom/${result.venda_id}` });
                }
                atualizarCarrinhoDOM({ carrinho: [], total_carrinho: 0 });
                e.target.reset();
                document.getElementById('barcode_input').focus();
            } else { showToast(`Erro: ${result.message}`, 'danger'); }
        } catch { showToast('Erro de comunicação ao finalizar venda.', 'danger'); }
    }
    
    async function handleAbrirModalFecharCaixa() {
        try {
            const response = await fetch(`${API_URL}/vendas/caixa/resumo`, {
                headers: { 'Accept': 'application/json' },
                credentials: 'include'
            });
            const data = await response.json();
            document.getElementById('resumo-abertura').textContent = formatarMoeda(data.valor_abertura);
            document.getElementById('resumo-dinheiro').textContent = formatarMoeda(data.total_dinheiro);
            document.getElementById('resumo-cartao').textContent = formatarMoeda(data.total_cartao);
            document.getElementById('resumo-pix').textContent = formatarMoeda(data.total_pix);
            document.getElementById('resumo-total-vendas').textContent = formatarMoeda(data.total_vendas);
            valorEsperadoCaixa = data.valor_abertura + data.total_dinheiro;
            document.getElementById('resumo-esperado-caixa').textContent = formatarMoeda(valorEsperadoCaixa);
            document.getElementById('modal-fechar-caixa').style.display = 'flex';
        } catch { showToast('Erro ao carregar resumo do caixa.', 'danger'); }
    }
    
    async function handleFecharCaixaSubmit(e) {
        e.preventDefault();
        const valorContado = document.getElementById('valor-contado').value;
        try {
            const response = await fetch(`${API_URL}/vendas/caixa/fechar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ valor_contado: valorContado }),
                credentials: 'include'
            });
            const result = await response.json();
            if (result.success) {
                showToast(result.message, 'success');
                setTimeout(() => {
                    // Recarrega a aplicação para voltar à tela de login
                    if (window.electronAPI) {
                        window.electronAPI.reloadApp();
                    } else {
                        window.location.reload();
                    }
                }, 2000);
            } else { showToast(`Erro: ${result.error}`, 'danger'); }
        } catch { showToast('Erro de comunicação ao fechar o caixa.', 'danger'); }
    }

    function attachVendasEventListeners() {
        document.getElementById('form-barcode').addEventListener('submit', async (e) => {
            e.preventDefault();
            const barcodeInput = document.getElementById('barcode_input');
            const barcode = barcodeInput.value.trim();
            if (!barcode) return;
            try {
                const response = await fetch(`${API_URL}/vendas/add_by_barcode`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ barcode }),
                    credentials: 'include'
                });
                const result = await response.json();
                if (result.success) {
                    atualizarCarrinhoDOM(result.data);
                    showToast(result.message, 'success');
                    barcodeInput.value = '';
                } else {
                    showToast(result.message, 'danger');
                    barcodeInput.select();
                }
            } catch { showToast('Erro de comunicação.', 'danger'); }
        });

        document.getElementById('form-add-item').addEventListener('submit', (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            handleAddItem(formData);
            e.target.reset();
        });

        document.getElementById('carrinho-tbody').addEventListener('click', (e) => {
            if (e.target && e.target.classList.contains('btn-remover-item')) {
                handleRemoveItem(e.target.dataset.index);
            }
        });
        
        document.getElementById('form-finalizar-venda').addEventListener('submit', handleFinalizarVenda);
        document.getElementById('forma_pagamento').addEventListener('change', () => {
            document.getElementById('bloco-pagamento-dinheiro').style.display = document.getElementById('forma_pagamento').value === 'Dinheiro' ? 'block' : 'none';
            calcularTroco();
        });
        document.getElementById('valor-pago').addEventListener('input', calcularTroco);
        document.getElementById('btn-fechar-caixa').addEventListener('click', handleAbrirModalFecharCaixa);
        document.getElementById('btn-close-modal').addEventListener('click', () => document.getElementById('modal-fechar-caixa').style.display = 'none');
        document.getElementById('form-fechar-caixa').addEventListener('submit', handleFecharCaixaSubmit);
        document.getElementById('valor-contado').addEventListener('input', () => {
            const valorContado = parseFloat(document.getElementById('valor-contado').value) || 0;
            const diferenca = valorContado - valorEsperadoCaixa;
            const diferencaDiv = document.getElementById('resumo-diferenca');
            diferencaDiv.textContent = `Diferença: ${formatarMoeda(diferenca)}`;
            diferencaDiv.style.color = diferenca < 0 ? '#dc3545' : '#28a745';
        });
    }

    async function renderMainInterface() {
        try {
            const [produtosRes, clientesRes] = await Promise.all([
                fetch(`${API_URL}/api/produtos`, { headers: { 'Accept': 'application/json' } }),
                fetch(`${API_URL}/api/clientes`, { headers: { 'Accept': 'application/json' } })
            ]);
            if (!produtosRes.ok || !clientesRes.ok) throw new Error('Falha ao carregar dados iniciais.');
            const [produtos, clientes] = await Promise.all([produtosRes.json(), clientesRes.json()]);
            const formasPagamento = [{ value: 'Dinheiro' }, { value: 'Cartão de Crédito' }, { value: 'Cartão de Débito' }, { value: 'Pix' }];

            mainView.innerHTML = `
                <div id="toast-container"></div>
                <div class="header-venda">
                    <h2>Nova Venda</h2>
                    <div>
                        <span>Operador: <strong>${currentUser.nome}</strong></span>
                        <button id="btn-fechar-caixa" class="btn btn-danger btn-sm" style="margin-left: 15px;">Fechar Caixa</button>
                    </div>
                </div>
                <div class="venda-container" id="venda-container">
                    <div class="coluna-produtos">
                        <div class="card"><form id="form-barcode" onsubmit="return false;"><label for="barcode_input">Código de Barras:</label><input type="text" id="barcode_input" class="form-control" autocomplete="off" autofocus></form></div>
                        <div class="card" style="margin-top: 20px;"><h3>Adicionar Item</h3><form id="form-add-item"><label for="produto_id">Buscar Produto:</label><input list="produtos-lista" name="produto_id" id="produto_id" class="form-control" required><datalist id="produtos-lista">${produtos.map(p => `<option value="${p.id}">${p.nome} (Estoque: ${p.estoque})</option>`).join('')}</datalist><label for="quantidade">Qtd:</label><input type="number" name="quantidade" id="quantidade" class="form-control" value="1" min="1"><button type="submit" class="btn btn-full-width">Adicionar</button></form></div>
                    </div>
                    <div class="coluna-carrinho">
                        <div class="card">
                            <h3>Carrinho</h3>
                            <table class="tabela-carrinho"><thead><tr><th>Produto</th><th>Qtd</th><th>Preço</th><th>Subtotal</th><th>Ação</th></tr></thead><tbody id="carrinho-tbody"><tr><td colspan="5" class="carrinho-vazio">Carrinho vazio.</td></tr></tbody></table>
                            <div id="area-finalizacao" style="display: none;">
                                <div class="total-carrinho"><strong id="display-total-carrinho" data-valor="0">Total: R$ 0,00</strong></div>
                                <form id="form-finalizar-venda">
                                    <fieldset><legend>Finalizar Venda</legend>
                                        <label for="cliente_id">Cliente:</label><select id="cliente_id" class="form-control"><option value="">Consumidor Final</option>${clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('')}</select>
                                        <label for="forma_pagamento">Pagamento:</label><select id="forma_pagamento" class="form-control">${formasPagamento.map(f => `<option value="${f.value}">${f.value}</option>`).join('')}</select>
                                        <div id="bloco-pagamento-dinheiro"><label for="valor-pago">Valor Pago:</label><input type="number" step="0.01" id="valor-pago" class="form-control"><div id="resumo-troco" style="text-align:center; font-weight:bold;">Troco: R$ 0,00</div></div>
                                        <button type="submit" class="btn btn-success btn-full-width">Finalizar</button>
                                    </fieldset>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
                <div id="modal-fechar-caixa" class="modal-overlay" style="display: none;">
                    <div class="modal-content"><div class="modal-header"><h3>Fechamento de Caixa</h3><button id="btn-close-modal" type="button" class="close-button">&times;</button></div>
                        <div class="modal-body">
                            <ul class="resumo-lista" style="list-style:none; padding:0;">
                                <li><span>Abertura:</span> <strong id="resumo-abertura"></strong></li>
                                <li><span>Vendas (Dinheiro):</span> <strong id="resumo-dinheiro"></strong></li>
                                <li><span>Vendas (Cartão):</span> <strong id="resumo-cartao"></strong></li>
                                <li><span>Vendas (Pix):</span> <strong id="resumo-pix"></strong></li><hr>
                                <li><strong>Total em Vendas:</strong> <strong id="resumo-total-vendas"></strong></li>
                            </ul>
                            <div class="card"><p>Total esperado em caixa:</p><p class="card-dado" id="resumo-esperado-caixa"></p></div>
                            <form id="form-fechar-caixa">
                                <label for="valor-contado">Valor contado em dinheiro:</label><input type="number" step="0.01" id="valor-contado" class="form-control" required>
                                <div id="resumo-diferenca" style="margin-top: 15px; font-weight: bold;"></div>
                                <button type="submit" class="btn btn-success btn-full-width">Confirmar Fechamento</button>
                            </form>
                        </div>
                    </div>
                </div>
            `;
            attachVendasEventListeners();
        } catch (error) {
            mainView.innerHTML = `<div class="alert alert-danger">Erro ao carregar a interface de vendas. ${error.message}</div>`;
        }
    }

    renderLoginView();
});