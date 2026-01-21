from flask_sqlalchemy import SQLAlchemy
from datetime import datetime, timedelta
from decimal import Decimal

db = SQLAlchemy()


class Cliente(db.Model):
    __tablename__ = 'clientes'
    
    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(200), nullable=False)
    curp = db.Column(db.String(18), unique=True, nullable=False)
    correo = db.Column(db.String(100), nullable=False)
    telefono = db.Column(db.String(20), nullable=False)
    fecha_registro = db.Column(db.DateTime, default=datetime.utcnow)
    
    creditos = db.relationship('Credito', backref='cliente', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'nombre': self.nombre,
            'curp': self.curp,
            'correo': self.correo,
            'telefono': self.telefono,
            'fecha_registro': self.fecha_registro.strftime('%Y-%m-%d %H:%M:%S')
        }


class Credito(db.Model):
    __tablename__ = 'creditos'
    
    id = db.Column(db.Integer, primary_key=True)
    cliente_id = db.Column(db.Integer, db.ForeignKey('clientes.id'), nullable=False)
    monto = db.Column(db.Numeric(10, 2), nullable=False)
    plazo = db.Column(db.Integer, nullable=False)  # 3, 6 o 12 meses
    tasa_anual = db.Column(db.Numeric(5, 2), nullable=False)  # Tasa anual: 8%, 6% o 4%
    cuota_mensual = db.Column(db.Numeric(10, 2), nullable=False)
    saldo_pendiente = db.Column(db.Numeric(10, 2), nullable=False)
    capital_pendiente = db.Column(db.Numeric(10, 2), nullable=False)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    estado = db.Column(db.String(20), default='ACTIVO')
    
    pagos = db.relationship('Pago', backref='credito', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'cliente_id': self.cliente_id,
            'monto': float(self.monto),
            'plazo': self.plazo,
            'tasa_anual': float(self.tasa_anual),
            'cuota_mensual': float(self.cuota_mensual),
            'saldo_pendiente': float(self.saldo_pendiente),
            'capital_pendiente': float(self.capital_pendiente),
            'fecha_creacion': self.fecha_creacion.strftime('%Y-%m-%d %H:%M:%S'),
            'estado': self.estado
        }
    
    def calcular_tabla_amortizacion(self):
        # Sistema francés: cuota fija, interés y capital varían
        tabla = []
        saldo_actual = float(self.monto)
        tasa_m = float(self.tasa_anual) / 100 / 12 
        cuota_fija = float(self.cuota_mensual)
        fecha_inicio = self.fecha_creacion
        
        for i in range(1, self.plazo + 1):
            interes_mes = saldo_actual * tasa_m
            abono_cap = cuota_fija - interes_mes
            
            # En el último pago, ajustar para que quede en cero exacto
            # Evita centavos flotantes por redondeo
            if i == self.plazo:
                abono_cap = saldo_actual  # el último abono es todo lo que queda
                cuota_final = interes_mes + abono_cap
                saldo_actual = 0
            else:
                cuota_final = cuota_fija
                saldo_actual = saldo_actual - abono_cap
            
            # Uso 30 días por mes como aproximación
            # No es perfecto pero funciona para este caso
            fecha_pago = fecha_inicio + timedelta(days=30 * i)
            
            tabla.append({
                'numero_pago': i,
                'fecha_pago': fecha_pago.strftime('%Y-%m-%d'),
                'cuota_mensual': round(cuota_final, 2),
                'abono_capital': round(abono_cap, 2),
                'interes': round(interes_mes, 2),
                'saldo_pendiente': round(max(0, saldo_actual), 2)
            })
        
        return tabla


class Pago(db.Model):
    __tablename__ = 'pagos'
    
    id = db.Column(db.Integer, primary_key=True)
    credito_id = db.Column(db.Integer, db.ForeignKey('creditos.id'), nullable=False)
    monto_pagado = db.Column(db.Numeric(10, 2), nullable=False)
    tipo_pago = db.Column(db.String(20), nullable=False)  # CUOTA o LIQUIDACION
    numero_cuota = db.Column(db.Integer, nullable=True)  # Solo para pagos de cuota
    fecha_pago = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'credito_id': self.credito_id,
            'monto_pagado': float(self.monto_pagado),
            'tipo_pago': self.tipo_pago,
            'numero_cuota': self.numero_cuota,
            'fecha_pago': self.fecha_pago.strftime('%Y-%m-%d %H:%M:%S')
        }
