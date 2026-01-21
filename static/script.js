let clientes = [];
let creditos = [];
let todosLosCreditos = [];
let creditosActivos = [];
let clienteEditando = null;
let creditoPago = null;

document.addEventListener('DOMContentLoaded', function() {
    inicializarTabs();
    cargarDashboard();
    cargarClientes();
    cargarCreditos();
    cargarClientesSelect();
});

function inicializarTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            
            tabButtons.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(targetTab).classList.add('active');
            
            if (targetTab === 'dashboard') {
                cargarDashboard();
            } else if (targetTab === 'clientes') {
                cargarClientes();
            } else if (targetTab === 'creditos') {
                cargarCreditos();
            } else if (targetTab === 'pagos') {
                buscarCreditosActivos();
            }
        });
    });
}

async function cargarDashboard() {
    try {
        const response = await fetch('/api/dashboard');
        const datos = await response.json();
        
        document.getElementById('statClientes').textContent = datos.total_clientes;
        document.getElementById('statCreditos').textContent = datos.total_creditos;
        document.getElementById('statActivos').textContent = datos.creditos_activos;
        document.getElementById('statMonto').textContent = '$' + formatCurrency(datos.monto_total_prestado);
        document.getElementById('statSaldo').textContent = '$' + formatCurrency(datos.saldo_pendiente_total);
        document.getElementById('statPorcentaje').textContent = datos.porcentaje_cobrado + '%';
        
        await cargarProximosPagos();
    } catch (error) {
        mostrarToast('Error al cargar dashboard', 'error');
        console.error('Error:', error);
    }
}

async function cargarProximosPagos() {
    try {
        const response = await fetch('/api/pagos/proximos');
        const proximos = await response.json();
        const tbody = document.getElementById('tbodyProximosPagos');
        const contador = document.getElementById('totalProximosPagos');
        
        if (proximos.length === 1) {
            contador.textContent = '1 pago próximo';
        } else {
            contador.textContent = `${proximos.length} pagos próximos`;
        }
        
        if (proximos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="loading">No hay pagos próximos programados</td></tr>';
            return;
        }
        
        let html = '';
        for (let p of proximos) {
            // Determinar el estilo según los días restantes
            let claseBadge = 'normal';
            let textoBadge = `${p.dias_restantes} días`;
            let icono = 'fa-calendar-check';
            
            if (p.dias_restantes < 0) {
                claseBadge = 'vencido';
                textoBadge = `Vencido (${Math.abs(p.dias_restantes)} días)`;
                icono = 'fa-exclamation-circle';
            } else if (p.dias_restantes <= 3) {
                claseBadge = 'urgente';
                textoBadge = `${p.dias_restantes} días`;
                icono = 'fa-exclamation-triangle';
            } else if (p.dias_restantes <= 7) {
                claseBadge = 'proximo';
                textoBadge = `${p.dias_restantes} días`;
                icono = 'fa-clock';
            }
            
            // Formatear la fecha
            const fechaObj = new Date(p.fecha_esperada);
            const fechaFormateada = fechaObj.toLocaleDateString('es-MX', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            });
            
            html += `
                <tr>
                    <td><strong>${p.cliente}</strong></td>
                    <td><span class="badge badge-info">#${p.credito_id}</span></td>
                    <td>Cuota ${p.cuota_numero}</td>
                    <td class="currency"><strong>$${formatCurrency(p.monto_cuota)}</strong></td>
                    <td>${fechaFormateada}</td>
                    <td>
                        <span class="pago-badge ${claseBadge}">
                            <i class="fas ${icono}"></i>
                            ${textoBadge}
                        </span>
                    </td>
                </tr>
            `;
        }
        
        tbody.innerHTML = html;
    } catch (error) {
        console.error('Error al cargar próximos pagos:', error);
    }
}

async function cargarClientes() {
    try {
        const response = await fetch('/api/clientes');
        clientes = await response.json();
        mostrarClientes();
    } catch (error) {
        mostrarToast('Error al cargar clientes', 'error');
        console.error('Error:', error);
    }
}

async function buscarClientes() {
    const texto = document.getElementById('buscarCliente').value.trim();
    
    if (!texto) {
        cargarClientes();
        return;
    }
    
    try {
        const response = await fetch(`/api/clientes/buscar?q=${encodeURIComponent(texto)}`);
        clientes = await response.json();
        mostrarClientes();
    } catch (error) {
        mostrarToast('Error al buscar clientes', 'error');
        console.error('Error:', error);
    }
}

function mostrarClientes() {
    const tbody = document.getElementById('tbodyClientes');
    
    if (clientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="loading">No hay clientes registrados</td></tr>';
        return;
    }
    
    tbody.innerHTML = clientes.map(cliente => `
        <tr>
            <td>${cliente.id}</td>
            <td>${cliente.nombre}</td>
            <td>${cliente.curp}</td>
            <td>${cliente.correo}</td>
            <td>${cliente.telefono}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-primary" onclick="verResumenCliente(${cliente.id})" title="Ver resumen">
                        <i class="fas fa-info-circle"></i>
                    </button>
                    <button class="btn btn-sm btn-success" onclick="editarCliente(${cliente.id})">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="eliminarCliente(${cliente.id})">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function abrirModalCliente(cliente = null) {
    clienteEditando = cliente;
    const modal = document.getElementById('modalCliente');
    const form = document.getElementById('formCliente');
    const titulo = document.getElementById('tituloModalCliente');
    
    if (cliente) {
        titulo.textContent = 'Editar Cliente';
        document.getElementById('clienteId').value = cliente.id;
        document.getElementById('nombre').value = cliente.nombre;
        document.getElementById('curp').value = cliente.curp;
        document.getElementById('correo').value = cliente.correo;
        document.getElementById('telefono').value = cliente.telefono;
    } else {
        titulo.textContent = 'Nuevo Cliente';
        form.reset();
        document.getElementById('clienteId').value = '';
    }
    
    modal.classList.add('active');
}

function cerrarModalCliente() {
    document.getElementById('modalCliente').classList.remove('active');
    clienteEditando = null;
    document.getElementById('formCliente').reset();
}

async function guardarCliente(event) {
    event.preventDefault();
    
    const datos = {
        nombre: document.getElementById('nombre').value,
        curp: document.getElementById('curp').value.toUpperCase(),
        correo: document.getElementById('correo').value,
        telefono: document.getElementById('telefono').value
    };
    
    const id = document.getElementById('clienteId').value;
    const url = id ? `/api/clientes/${id}` : '/api/clientes';
    const metodo = id ? 'PUT' : 'POST';
    
    try {
        const response = await fetch(url, {
            method: metodo,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(datos)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Error al guardar cliente');
        }
        
        const mensaje = id ? 'Cliente actualizado correctamente' : 'Cliente creado correctamente';
        mostrarToast(mensaje, 'success');
        
        cerrarModalCliente();
        cargarClientes();
        cargarClientesSelect();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

function editarCliente(id) {
    const cliente = clientes.find(c => c.id === id);
    if (cliente) {
        abrirModalCliente(cliente);
    }
}

async function eliminarCliente(id) {
    if (!confirm('¿Está seguro de eliminar este cliente?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/clientes/${id}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Error al eliminar cliente');
        }
        
        mostrarToast('Cliente eliminado correctamente', 'success');
        cargarClientes();
        cargarClientesSelect();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

async function cargarCreditos() {
    try {
        const response = await fetch('/api/creditos');
        todosLosCreditos = await response.json();
        creditos = todosLosCreditos;
        mostrarCreditos();
    } catch (error) {
        mostrarToast('Error al cargar créditos', 'error');
        console.error('Error:', error);
    }
}

async function buscarCreditos() {
    const texto = document.getElementById('buscarCreditoEnLista').value.trim().toLowerCase();
    
    if (!texto) {
        creditos = todosLosCreditos;
        mostrarCreditos();
        return;
    }
    
    creditos = todosLosCreditos.filter(function(c) {
        const idStr = c.id.toString();
        const cliente = c.cliente.nombre.toLowerCase();
        const monto = formatCurrency(c.monto).toLowerCase();
        const estado = c.estado.toLowerCase();
        const plazo = `${c.plazo} meses`;
        
        return idStr.includes(texto) ||
               cliente.includes(texto) ||
               monto.includes(texto) ||
               estado.includes(texto) ||
               plazo.includes(texto);
    });
    
    mostrarCreditos();
}

function mostrarCreditos() {
    const tbody = document.getElementById('tbodyCreditos');
    
    if (creditos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="loading">No hay créditos registrados</td></tr>';
        return;
    }
    
    tbody.innerHTML = creditos.map(credito => {
        const estadoBadge = credito.estado === 'ACTIVO' 
            ? '<span class="badge badge-success">Activo</span>'
            : '<span class="badge badge-warning">Liquidado</span>';
        
        return `
            <tr>
                <td>${credito.id}</td>
                <td>${credito.cliente.nombre}</td>
                <td class="currency">$${formatCurrency(credito.monto)}</td>
                <td>${credito.plazo} meses</td>
                <td>${credito.tasa_anual}%</td>
                <td class="currency">$${formatCurrency(credito.cuota_mensual)}</td>
                <td class="currency">$${formatCurrency(credito.saldo_pendiente)}</td>
                <td>${estadoBadge}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-info" onclick="verHistorialPagos(${credito.id})" title="Ver historial">
                            <i class="fas fa-history"></i>
                        </button>
                        <button class="btn btn-sm btn-primary" onclick="verTablaAmortizacion(${credito.id})">
                            <i class="fas fa-table"></i> Tabla
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function cargarClientesSelect() {
    try {
        const response = await fetch('/api/clientes');
        const listaClientes = await response.json();
        const select = document.getElementById('clienteSelect');
        
        // Llenar el select con los clientes
        let opciones = '<option value="">Seleccione un cliente...</option>';
        for (let cliente of listaClientes) {
            opciones += `<option value="${cliente.id}">${cliente.nombre} (${cliente.curp})</option>`;
        }
        select.innerHTML = opciones;
    } catch (error) {
        console.error('Error al cargar clientes:', error);
    }
}

function abrirModalCredito() {
    const modal = document.getElementById('modalCredito');
    document.getElementById('formCredito').reset();
    document.getElementById('tasaDisplay').value = 'Seleccione un plazo';
    modal.classList.add('active');
}

function abrirModalSimulador() {
    document.getElementById('modalSimulador').classList.add('active');
    document.getElementById('formSimulador').reset();
    document.getElementById('resultadoSimulador').style.display = 'none';
}

function cerrarModalSimulador() {
    document.getElementById('modalSimulador').classList.remove('active');
    document.getElementById('resultadoSimulador').style.display = 'none';
}

async function simularCredito(event) {
    event.preventDefault();
    
    const datos = {
        monto: parseFloat(document.getElementById('simMonto').value),
        plazo: parseInt(document.getElementById('simPlazo').value)
    };
    
    try {
        const response = await fetch('/api/simular-credito', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(datos)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Error al simular crédito');
        }
        
        const resultado = await response.json();
        mostrarResultadoSimulacion(resultado);
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

function mostrarResultadoSimulacion(resultado) {
    const div = document.getElementById('resultadoSimulador');
    div.style.display = 'block';
    div.innerHTML = `
        <div class="info-box">
            <h4>Resultado de la Simulación</h4>
            <p><strong>Monto:</strong> $${formatCurrency(resultado.monto)}</p>
            <p><strong>Plazo:</strong> ${resultado.plazo} meses</p>
            <p><strong>Tasa Anual:</strong> ${resultado.tasa_anual}%</p>
            <p><strong>Cuota Mensual:</strong> $${formatCurrency(resultado.cuota_mensual)}</p>
            <p><strong>Total a Pagar:</strong> $${formatCurrency(resultado.total_a_pagar)}</p>
            <p><strong>Total de Intereses:</strong> $${formatCurrency(resultado.total_intereses)}</p>
        </div>
    `;
}

function cerrarModalCredito() {
    document.getElementById('modalCredito').classList.remove('active');
}

function actualizarTasa() {
    const plazo = document.getElementById('plazo').value;
    const tasas = {3: '8%', 6: '6%', 12: '4%'};
    document.getElementById('tasaDisplay').value = tasas[plazo] || 'Seleccione un plazo';
}

async function guardarCredito(event) {
    event.preventDefault();
    
    const datos = {
        cliente_id: parseInt(document.getElementById('clienteSelect').value),
        monto: parseFloat(document.getElementById('monto').value),
        plazo: parseInt(document.getElementById('plazo').value)
    };
    
    try {
        const response = await fetch('/api/creditos', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(datos)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Error al crear crédito');
        }
        
        const creditoCreado = await response.json();
        mostrarToast('Crédito creado correctamente', 'success');
        cerrarModalCredito();
        cargarCreditos();
        
        // Mostrar la tabla de amortización automáticamente
        // Le puse un pequeño delay para que se vea mejor la animación
        setTimeout(function() {
            verTablaAmortizacion(creditoCreado.id);
        }, 500);
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

async function verTablaAmortizacion(creditoId) {
    try {
        const response = await fetch(`/api/creditos/${creditoId}`);
        const credito = await response.json();
        
        const modal = document.getElementById('modalAmortizacion');
        const contenido = document.getElementById('contenidoAmortizacion');
        
        let html = `
            <div style="padding: 20px;">
                <h4 style="margin-bottom: 15px;">Crédito #${credito.id} - ${credito.cliente.nombre}</h4>
                <p style="margin-bottom: 20px; color: #64748b;">
                    Monto: $${formatCurrency(credito.monto)} | 
                    Plazo: ${credito.plazo} meses | 
                    Tasa: ${credito.tasa_anual}% anual | 
                    Cuota Mensual: $${formatCurrency(credito.cuota_mensual)}
                </p>
                <table>
                    <thead>
                        <tr>
                            <th>No. Pago</th>
                            <th>Fecha de Pago</th>
                            <th>Cuota Mensual</th>
                            <th>Abono a Capital</th>
                            <th>Interés</th>
                            <th>Saldo Pendiente</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        for (let fila of credito.tabla_amortizacion) {
            html += `
                <tr>
                    <td>${fila.numero_pago}</td>
                    <td>${fila.fecha_pago}</td>
                    <td class="currency">$${formatCurrency(fila.cuota_mensual)}</td>
                    <td class="currency">$${formatCurrency(fila.abono_capital)}</td>
                    <td class="currency">$${formatCurrency(fila.interes)}</td>
                    <td class="currency">$${formatCurrency(fila.saldo_pendiente)}</td>
                </tr>
            `;
        }
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
        
        contenido.innerHTML = html;
        modal.classList.add('active');
    } catch (error) {
        mostrarToast('Error al cargar tabla de amortización', 'error');
        console.error('Error:', error);
    }
}

function cerrarModalAmortizacion() {
    document.getElementById('modalAmortizacion').classList.remove('active');
}

async function verHistorialPagos(creditoId) {
    try {
        const response = await fetch(`/api/creditos/${creditoId}/historial`);
        const datos = await response.json();
        
        const modal = document.getElementById('modalHistorial');
        const contenido = document.getElementById('contenidoHistorial');
        
        let html = `
            <h4>Crédito #${datos.credito.id} - ${datos.cliente.nombre}</h4>
            <div class="info-box" style="margin-bottom: 20px;">
                <p><strong>Monto Original:</strong> $${formatCurrency(datos.credito.monto)}</p>
                <p><strong>Saldo Pendiente:</strong> $${formatCurrency(datos.credito.saldo_pendiente)}</p>
                <p><strong>Total Pagado:</strong> $${formatCurrency(datos.total_pagado)}</p>
                <p><strong>Cuotas Pagadas:</strong> ${datos.cuotas_pagadas} de ${datos.credito.plazo}</p>
                <p><strong>Progreso:</strong> ${datos.progreso}%</p>
            </div>
            <h5>Historial de Pagos</h5>
            <table>
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>Tipo</th>
                        <th>Cuota #</th>
                        <th>Monto Pagado</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        if (datos.pagos.length === 0) {
            html += '<tr><td colspan="4" class="loading">No hay pagos registrados</td></tr>';
        } else {
            for (let pago of datos.pagos) {
                const badgeClass = pago.tipo_pago === 'CUOTA' ? 'badge-success' : 'badge-warning';
                html += `
                    <tr>
                        <td>${pago.fecha_pago}</td>
                        <td><span class="badge ${badgeClass}">${pago.tipo_pago}</span></td>
                        <td>${pago.numero_cuota || '-'}</td>
                        <td class="currency">$${formatCurrency(pago.monto_pagado)}</td>
                    </tr>
                `;
            }
        }
        
        html += `
                </tbody>
            </table>
        `;
        
        contenido.innerHTML = html;
        modal.classList.add('active');
    } catch (error) {
        mostrarToast('Error al cargar historial', 'error');
        console.error('Error:', error);
    }
}

function cerrarModalHistorial() {
    document.getElementById('modalHistorial').classList.remove('active');
}

async function verResumenCliente(clienteId) {
    try {
        const response = await fetch(`/api/clientes/${clienteId}/resumen`);
        const datos = await response.json();
        
        const modal = document.getElementById('modalResumenCliente');
        const contenido = document.getElementById('contenidoResumenCliente');
        
        let html = `
            <h4>${datos.cliente.nombre}</h4>
            <div class="info-box" style="margin-bottom: 20px;">
                <p><strong>CURP:</strong> ${datos.cliente.curp}</p>
                <p><strong>Correo:</strong> ${datos.cliente.correo}</p>
                <p><strong>Teléfono:</strong> ${datos.cliente.telefono}</p>
            </div>
            <h5>Estadísticas</h5>
            <div class="info-box" style="margin-bottom: 20px;">
                <p><strong>Total Créditos:</strong> ${datos.estadisticas.total_creditos}</p>
                <p><strong>Créditos Activos:</strong> ${datos.estadisticas.creditos_activos}</p>
                <p><strong>Créditos Liquidados:</strong> ${datos.estadisticas.creditos_liquidados}</p>
                <p><strong>Monto Total Prestado:</strong> $${formatCurrency(datos.estadisticas.monto_total_prestado)}</p>
                <p><strong>Saldo Total Pendiente:</strong> $${formatCurrency(datos.estadisticas.saldo_total_pendiente)}</p>
                <p><strong>Total Pagado:</strong> $${formatCurrency(datos.estadisticas.total_pagado)}</p>
                <p><strong>Porcentaje Pagado:</strong> ${datos.estadisticas.porcentaje_pagado}%</p>
            </div>
            <h5>Créditos</h5>
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Monto</th>
                            <th>Plazo</th>
                            <th>Saldo</th>
                            <th>Estado</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        if (datos.creditos.length === 0) {
            html += '<tr><td colspan="5" class="loading">No tiene créditos</td></tr>';
        } else {
            for (let credito of datos.creditos) {
                const badge = credito.estado === 'ACTIVO' 
                    ? '<span class="badge badge-success">Activo</span>'
                    : '<span class="badge badge-warning">Liquidado</span>';
                html += `
                    <tr>
                        <td>${credito.id}</td>
                        <td class="currency">$${formatCurrency(credito.monto)}</td>
                        <td>${credito.plazo} meses</td>
                        <td class="currency">$${formatCurrency(credito.saldo_pendiente)}</td>
                        <td>${badge}</td>
                    </tr>
                `;
            }
        }
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
        
        contenido.innerHTML = html;
        modal.classList.add('active');
    } catch (error) {
        mostrarToast('Error al cargar resumen', 'error');
        console.error('Error:', error);
    }
}

function cerrarModalResumenCliente() {
    document.getElementById('modalResumenCliente').classList.remove('active');
}

async function buscarCreditosActivos() {
    const texto = document.getElementById('buscarCredito').value.toLowerCase();
    
    try {
        const response = await fetch('/api/creditos/activos');
        creditosActivos = await response.json();
        
        // Filtrar si hay texto de busqueda
        if (texto) {
            creditosActivos = creditosActivos.filter(function(c) {
                return c.id.toString().includes(texto) ||
                       c.cliente.nombre.toLowerCase().includes(texto) ||
                       c.cliente.curp.toLowerCase().includes(texto);
            });
        }
        
        mostrarCreditosActivos();
    } catch (error) {
        mostrarToast('Error al buscar créditos', 'error');
        console.error('Error:', error);
    }
}

function mostrarCreditosActivos() {
    const tbody = document.getElementById('tbodyPagos');
    
    if (creditosActivos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="loading">No se encontraron créditos activos</td></tr>';
        return;
    }
    
    tbody.innerHTML = creditosActivos.map(credito => `
        <tr>
            <td>${credito.id}</td>
            <td>${credito.cliente.nombre}</td>
            <td class="currency">$${formatCurrency(credito.monto)}</td>
            <td class="currency">$${formatCurrency(credito.saldo_pendiente)}</td>
            <td class="currency">$${formatCurrency(credito.capital_pendiente)}</td>
            <td class="currency">$${formatCurrency(credito.cuota_mensual)}</td>
            <td>
                <button class="btn btn-sm btn-success" onclick="abrirModalPago(${credito.id})">
                    <i class="fas fa-money-bill-wave"></i> Registrar Pago
                </button>
            </td>
        </tr>
    `).join('');
}

async function abrirModalPago(creditoId) {
    try {
        const credito = creditosActivos.find(c => c.id === creditoId);
        if (!credito) {
            mostrarToast('Crédito no encontrado', 'error');
            return;
        }
        
        creditoPago = credito;
        
        document.getElementById('infoCliente').textContent = credito.cliente.nombre;
        document.getElementById('infoSaldo').textContent = formatCurrency(credito.saldo_pendiente);
        document.getElementById('infoCapital').textContent = formatCurrency(credito.capital_pendiente);
        document.getElementById('infoCuota').textContent = formatCurrency(credito.cuota_mensual);
        document.getElementById('creditoIdPago').value = credito.id;
        
        actualizarMontoPago();
        
        document.getElementById('modalPago').classList.add('active');
    } catch (error) {
        mostrarToast('Error al abrir modal de pago', 'error');
        console.error(error);
    }
}

function cerrarModalPago() {
    document.getElementById('modalPago').classList.remove('active');
    creditoPago = null;
    document.getElementById('formPago').reset();
}

function actualizarMontoPago() {
    const tipoPago = document.getElementById('tipoPago').value;
    const montoInput = document.getElementById('montoPago');
    
    if (creditoPago) {
        if (tipoPago === 'LIQUIDACION') {
            montoInput.value = creditoPago.capital_pendiente;
            montoInput.min = creditoPago.capital_pendiente;
        } else {
            montoInput.value = creditoPago.cuota_mensual;
            montoInput.min = creditoPago.cuota_mensual;
        }
    }
}

async function registrarPago(event) {
    event.preventDefault();
    
    // Obtener datos del formulario
    const datos = {
        credito_id: parseInt(document.getElementById('creditoIdPago').value),
        tipo_pago: document.getElementById('tipoPago').value,
        monto_pagado: parseFloat(document.getElementById('montoPago').value)
    };
    
    try {
        const response = await fetch('/api/pagos', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(datos)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Error al registrar pago');
        }
        
        // Mensaje segun el tipo de pago
        let mensaje = 'Pago registrado correctamente';
        if (datos.tipo_pago === 'LIQUIDACION') {
            mensaje = 'Crédito liquidado correctamente';
        }
        
        mostrarToast(mensaje, 'success');
        cerrarModalPago();
        buscarCreditosActivos();
        cargarCreditos();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

// Funciones auxiliares
function formatCurrency(amount) {
    // Formatear como dinero mexicano
    return new Intl.NumberFormat('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
}

function mostrarToast(mensaje, tipo = 'success') {
    // Notificación en la esquina inferior derecha
    const toast = document.getElementById('toast');
    toast.textContent = mensaje;
    toast.className = `toast ${tipo} show`;
    
    // Se oculta automáticamente después de 3 segundos
    setTimeout(function() {
        toast.classList.remove('show');
    }, 3000);
}
