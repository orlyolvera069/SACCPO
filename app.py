from flask import Flask, render_template, request, jsonify
from models import db, Cliente, Credito, Pago
from datetime import datetime
from dateutil.relativedelta import relativedelta
from decimal import Decimal
from sqlalchemy import func, or_
import re

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///financiera.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db.init_app(app)

# Validaciones
def validar_curp(curp):
    # Esta regex la saqué de internet, funciona bien
    pattern = r'^[A-Z]{4}\d{6}[HM][A-Z]{5}[0-9A-Z]\d$'
    return bool(re.match(pattern, curp.upper()))

def validar_email(email):
    # Validación básica, no es perfecta pero funciona
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return bool(re.match(pattern, email))

def validar_telefono(telefono):
    # Quito espacios y valido
    tel_limpio = telefono.replace(' ', '')
    pattern = r'^[\d\-\+\(\)]{10,15}$'
    return bool(re.match(pattern, tel_limpio))

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/dashboard', methods=['GET'])
def obtener_dashboard():
    total_clientes = Cliente.query.count()
    total_creditos = Credito.query.count()
    creditos_activos = Credito.query.filter_by(estado='ACTIVO').count()
    creditos_liquidados = Credito.query.filter_by(estado='LIQUIDADO').count()
    
    monto_total_prestado = db.session.query(func.sum(Credito.monto)).scalar()
    if monto_total_prestado is None:
        monto_total_prestado = Decimal('0')
    
    saldo_pendiente_total = db.session.query(func.sum(Credito.saldo_pendiente)).filter(
        Credito.estado == 'ACTIVO'
    ).scalar()
    if saldo_pendiente_total is None:
        saldo_pendiente_total = Decimal('0')
    
    total_pagado = float(monto_total_prestado) - float(saldo_pendiente_total)
    
    porcentaje = 0
    if monto_total_prestado > 0:
        porcentaje = round((total_pagado / float(monto_total_prestado)) * 100, 2)
    
    return jsonify({
        'total_clientes': total_clientes,
        'total_creditos': total_creditos,
        'creditos_activos': creditos_activos,
        'creditos_liquidados': creditos_liquidados,
        'monto_total_prestado': float(monto_total_prestado),
        'saldo_pendiente_total': float(saldo_pendiente_total),
        'total_cobrado': total_pagado,
        'porcentaje_cobrado': porcentaje
    })

@app.route('/api/clientes', methods=['GET'])
def obtener_clientes():
    clientes = Cliente.query.all()
    return jsonify([cliente.to_dict() for cliente in clientes])

@app.route('/api/clientes/<int:id>', methods=['GET'])
def obtener_cliente(id):
    cliente = Cliente.query.get_or_404(id)
    return jsonify(cliente.to_dict())

@app.route('/api/clientes', methods=['POST'])
def crear_cliente():
    data = request.json
    
    nombre = data.get('nombre', '').strip()
    if not nombre or len(nombre) < 3:
        return jsonify({'error': 'El nombre debe tener al menos 3 caracteres'}), 400
    
    curp = data.get('curp', '').strip().upper()
    if not validar_curp(curp):
        return jsonify({'error': 'CURP inválido'}), 400
    
    # Verificar que no exista ya
    existe = Cliente.query.filter_by(curp=curp).first()
    if existe:
        return jsonify({'error': 'Ya existe un cliente con este CURP'}), 400
    
    correo = data.get('correo', '').strip()
    if not validar_email(correo):
        return jsonify({'error': 'Correo electrónico inválido'}), 400
    
    telefono = data.get('telefono', '').strip()
    if not validar_telefono(telefono):
        return jsonify({'error': 'Teléfono inválido'}), 400
    
    nuevo_cliente = Cliente(
        nombre=nombre,
        curp=curp,
        correo=correo.lower(),  # guardar en minusculas
        telefono=telefono
    )
    
    db.session.add(nuevo_cliente)
    db.session.commit()
    
    return jsonify(nuevo_cliente.to_dict()), 201

@app.route('/api/clientes/<int:id>', methods=['PUT'])
def actualizar_cliente(id):
    cliente = Cliente.query.get_or_404(id)
    data = request.json
    
    nombre = data.get('nombre', '').strip()
    if not nombre or len(nombre) < 3:
        return jsonify({'error': 'El nombre debe tener al menos 3 caracteres'}), 400
    
    curp = data.get('curp', '').strip().upper()
    if not validar_curp(curp):
        return jsonify({'error': 'CURP inválido'}), 400
    
    otro_cliente = Cliente.query.filter_by(curp=curp).first()
    if otro_cliente and otro_cliente.id != id:
        return jsonify({'error': 'Ya existe otro cliente con este CURP'}), 400
    
    correo = data.get('correo', '').strip()
    if not validar_email(correo):
        return jsonify({'error': 'Correo electrónico inválido'}), 400
    
    telefono = data.get('telefono', '').strip()
    if not validar_telefono(telefono):
        return jsonify({'error': 'Teléfono inválido'}), 400
    
    cliente.nombre = nombre
    cliente.curp = curp
    cliente.correo = correo.lower()
    cliente.telefono = telefono
    
    db.session.commit()
    
    return jsonify(cliente.to_dict())

@app.route('/api/clientes/<int:id>', methods=['DELETE'])
def eliminar_cliente(id):
    cliente = Cliente.query.get_or_404(id)
    
    tiene_creditos = Credito.query.filter_by(cliente_id=id, estado='ACTIVO').count()
    if tiene_creditos > 0:
        return jsonify({'error': 'No se puede eliminar el cliente porque tiene créditos activos'}), 400
    
    db.session.delete(cliente)
    db.session.commit()
    
    return jsonify({'message': 'Cliente eliminado correctamente'}), 200

@app.route('/api/clientes/buscar', methods=['GET'])
def buscar_clientes():
    busqueda = request.args.get('q', '').strip()
    if not busqueda:
        return jsonify([])
    
    # SQLite no tiene ilike, usar lower con like
    busqueda_lower = busqueda.lower()
    
    resultados = Cliente.query.filter(
        or_(
            func.lower(Cliente.nombre).like(f'%{busqueda_lower}%'),
            func.lower(Cliente.curp).like(f'%{busqueda_lower}%'),
            func.lower(Cliente.correo).like(f'%{busqueda_lower}%')
        )
    ).limit(10).all()  # máximo 10 resultados
    
    return jsonify([c.to_dict() for c in resultados])

@app.route('/api/clientes/<int:id>/resumen', methods=['GET'])
def resumen_cliente(id):
    cliente = Cliente.query.get_or_404(id)
    todos_creditos = Credito.query.filter_by(cliente_id=id).all()
    
    activos = []
    liquidados = []
    for c in todos_creditos:
        if c.estado == 'ACTIVO':
            activos.append(c)
        else:
            liquidados.append(c)
    
    monto_prestado = sum(float(c.monto) for c in todos_creditos)
    saldo_pend = sum(float(c.saldo_pendiente) for c in activos)
    pagado = monto_prestado - saldo_pend
    
    porcentaje = 0
    if monto_prestado > 0:
        porcentaje = round((pagado / monto_prestado) * 100, 2)
    
    return jsonify({
        'cliente': cliente.to_dict(),
        'estadisticas': {
            'total_creditos': len(todos_creditos),
            'creditos_activos': len(activos),
            'creditos_liquidados': len(liquidados),
            'monto_total_prestado': round(monto_prestado, 2),
            'saldo_total_pendiente': round(saldo_pend, 2),
            'total_pagado': round(pagado, 2),
            'porcentaje_pagado': porcentaje
        },
        'creditos': [c.to_dict() for c in todos_creditos]
    })

@app.route('/api/creditos', methods=['GET'])
def obtener_creditos():
    todos_creditos = Credito.query.all()
    resultado = []
    
    for credito in todos_creditos:
        credito_dict = credito.to_dict()
        credito_dict['cliente'] = credito.cliente.to_dict()
        resultado.append(credito_dict)
    
    return jsonify(resultado)

@app.route('/api/creditos/<int:id>', methods=['GET'])
def obtener_credito(id):
    credito = Credito.query.get_or_404(id)
    respuesta = credito.to_dict()
    respuesta['cliente'] = credito.cliente.to_dict()
    respuesta['tabla_amortizacion'] = credito.calcular_tabla_amortizacion()
    return jsonify(respuesta)

@app.route('/api/creditos/<int:id>/historial', methods=['GET'])
def historial_pagos_credito(id):
    credito = Credito.query.get_or_404(id)
    todos_pagos = Pago.query.filter_by(credito_id=id).order_by(Pago.fecha_pago.desc()).all()
    
    cuotas_pagadas = []
    for p in todos_pagos:
        if p.tipo_pago == 'CUOTA':
            cuotas_pagadas.append(p)
    
    total = 0
    for p in todos_pagos:
        total += float(p.monto_pagado)
    
    num_cuotas = len(cuotas_pagadas)
    cuotas_restantes = credito.plazo - num_cuotas
    progreso = 0
    if credito.plazo > 0:
        progreso = round((num_cuotas / credito.plazo) * 100, 2)
    
    return jsonify({
        'credito': credito.to_dict(),
        'cliente': credito.cliente.to_dict(),
        'pagos': [p.to_dict() for p in todos_pagos],
        'total_pagado': round(total, 2),
        'cuotas_pagadas': num_cuotas,
        'cuotas_restantes': cuotas_restantes,
        'progreso': progreso
    })

@app.route('/api/creditos', methods=['POST'])
def crear_credito():
    data = request.json
    
    cliente_id = data.get('cliente_id')
    if not cliente_id:
        return jsonify({'error': 'Debe seleccionar un cliente'}), 400
    
    cliente_obj = Cliente.query.get(cliente_id)
    if not cliente_obj:
        return jsonify({'error': 'Cliente no encontrado'}), 404
    
    monto = float(data.get('monto', 0))
    if monto <= 0:
        return jsonify({'error': 'El monto debe ser mayor a cero'}), 400
    
    plazo = int(data.get('plazo', 0))
    if plazo not in [3, 6, 12]:
        return jsonify({'error': 'El plazo debe ser 3, 6 o 12 meses'}), 400
    
    # Tasas: 3 meses = 8%, 6 meses = 6%, 12 meses = 4%
    tasas_dict = {3: 8, 6: 6, 12: 4}
    tasa = tasas_dict[plazo]
    
    # Formula del sistema frances: R = P * (i / (1 - (1 + i)^-n))
    # La busqué en internet y funciona bien
    tasa_mensual_decimal = tasa / 100 / 12
    denominador = 1 - (1 + tasa_mensual_decimal) ** -plazo
    cuota = monto * (tasa_mensual_decimal / denominador)
    
    # Usar Decimal para evitar problemas con los decimales
    nuevo_credito = Credito(
        cliente_id=cliente_id,
        monto=Decimal(str(monto)),
        plazo=plazo,
        tasa_anual=Decimal(str(tasa)),
        cuota_mensual=Decimal(str(round(cuota, 2))),
        saldo_pendiente=Decimal(str(monto)),  # al inicio es igual al monto
        capital_pendiente=Decimal(str(monto)),
        estado='ACTIVO'
    )
    
    db.session.add(nuevo_credito)
    db.session.commit()
    
    respuesta = nuevo_credito.to_dict()
    respuesta['cliente'] = cliente_obj.to_dict()
    respuesta['tabla_amortizacion'] = nuevo_credito.calcular_tabla_amortizacion()
    
    return jsonify(respuesta), 201

@app.route('/api/creditos/activos', methods=['GET'])
def obtener_creditos_activos():
    creditos_activos = Credito.query.filter_by(estado='ACTIVO').filter(
        Credito.saldo_pendiente > 0
    ).all()
    
    resultado = []
    for credito in creditos_activos:
        credito_data = credito.to_dict()
        credito_data['cliente'] = credito.cliente.to_dict()
        resultado.append(credito_data)
    
    return jsonify(resultado)

@app.route('/api/simular-credito', methods=['POST'])
def simular_credito():
    data = request.json
    monto = float(data.get('monto', 0))
    plazo = int(data.get('plazo', 0))
    
    if monto <= 0:
        return jsonify({'error': 'El monto debe ser mayor a cero'}), 400
    
    if plazo not in [3, 6, 12]:
        return jsonify({'error': 'El plazo debe ser 3, 6 o 12 meses'}), 400
    
    tasas = {3: 8, 6: 6, 12: 4}
    tasa = tasas[plazo]
    
    tasa_mensual = tasa / 100 / 12
    cuota = monto * (tasa_mensual / (1 - (1 + tasa_mensual) ** -plazo))
    
    total = cuota * plazo
    intereses = total - monto
    
    return jsonify({
        'monto': round(monto, 2),
        'plazo': plazo,
        'tasa_anual': tasa,
        'cuota_mensual': round(cuota, 2),
        'total_a_pagar': round(total, 2),
        'total_intereses': round(intereses, 2)
    })

@app.route('/api/pagos/proximos', methods=['GET'])
def proximos_pagos():
    creditos_activos = Credito.query.filter_by(estado='ACTIVO').all()
    lista_proximos = []
    
    for credito in creditos_activos:
        num_pagos = Pago.query.filter_by(credito_id=credito.id, tipo_pago='CUOTA').count()
        
        if num_pagos < credito.plazo:
            siguiente = num_pagos + 1
            # Usar relativedelta para meses exactos (no 30 días fijos)
            fecha_esperada = credito.fecha_creacion + relativedelta(months=siguiente)
            dias = (fecha_esperada - datetime.now()).days
            
            lista_proximos.append({
                'credito_id': credito.id,
                'cliente': credito.cliente.nombre,
                'cuota_numero': siguiente,
                'monto_cuota': float(credito.cuota_mensual),
                'fecha_esperada': fecha_esperada.strftime('%Y-%m-%d'),
                'dias_restantes': dias,
                'saldo_pendiente': float(credito.saldo_pendiente)
            })
    
    # Ordenar por fecha, los más próximos primero
    lista_proximos.sort(key=lambda x: x['fecha_esperada'])
    
    return jsonify(lista_proximos[:20])  # máximo 20 para no saturar


@app.route('/api/pagos', methods=['POST'])
def registrar_pago():
    data = request.json
    
    credito_id = data.get('credito_id')
    credito_obj = Credito.query.get_or_404(credito_id)
    
    # Verificar que el credito este activo
    if credito_obj.estado != 'ACTIVO':
        return jsonify({'error': 'El crédito no está activo'}), 400
    
    tipo = data.get('tipo_pago', 'CUOTA')
    monto = float(data.get('monto_pagado', 0))
    
    if monto <= 0:
        return jsonify({'error': 'El monto debe ser mayor a cero'}), 400
    
    if tipo == 'LIQUIDACION':
        capital_pend = float(credito_obj.capital_pendiente)
        if monto < capital_pend:
            return jsonify({'error': f'El monto debe ser al menos {capital_pend} para liquidar'}), 400
        
        nuevo_pago = Pago(
            credito_id=credito_id,
            monto_pagado=Decimal(str(capital_pend)),
            tipo_pago='LIQUIDACION',
            numero_cuota=None
        )
        
        credito_obj.saldo_pendiente = Decimal('0')
        credito_obj.capital_pendiente = Decimal('0')
        credito_obj.estado = 'LIQUIDADO'
        
    else:
        cuota_minima = float(credito_obj.cuota_mensual)
        if monto < cuota_minima:
            return jsonify({'error': f'El monto debe ser al menos {cuota_minima} para una cuota'}), 400
        
        num_pagos_anteriores = Pago.query.filter_by(credito_id=credito_id, tipo_pago='CUOTA').count()
        num_cuota = num_pagos_anteriores + 1
        
        if num_cuota > credito_obj.plazo:
            return jsonify({'error': f'No se pueden registrar más cuotas. Este crédito tiene un plazo de {credito_obj.plazo} meses y ya se han pagado {num_pagos_anteriores} cuotas'}), 400
        
        tasa_m = float(credito_obj.tasa_anual) / 100 / 12
        capital_actual = float(credito_obj.capital_pendiente)
        interes = capital_actual * tasa_m
        abono_cap = float(credito_obj.cuota_mensual) - interes
        
        nuevo_cap = capital_actual - abono_cap
        
        # Si queda muy poco capital, liquidar completamente
        # Puse 0.01 como tolerancia por los redondeos
        if nuevo_cap <= 0.01:
            nuevo_cap = 0
            credito_obj.estado = 'LIQUIDADO'
        
        # En el sistema francés, saldo_pendiente = capital_pendiente
        nuevo_cap_redondeado = round(max(0, nuevo_cap), 2)
        credito_obj.saldo_pendiente = Decimal(str(nuevo_cap_redondeado))
        credito_obj.capital_pendiente = Decimal(str(nuevo_cap_redondeado))
        
        nuevo_pago = Pago(
            credito_id=credito_id,
            monto_pagado=Decimal(str(monto)),
            tipo_pago='CUOTA',
            numero_cuota=num_cuota
        )
    
    db.session.add(nuevo_pago)
    db.session.commit()
    
    return jsonify(nuevo_pago.to_dict()), 201

if __name__ == '__main__':
    # Crear las tablas si no existen
    with app.app_context():
        db.create_all()
    
    app.run(debug=True, host='0.0.0.0', port=5000)
