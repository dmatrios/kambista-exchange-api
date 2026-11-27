import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Decimal from 'decimal.js';

export interface SunatQuote {
  compra: Decimal;
  venta: Decimal;
  origen: 'SUNAT';
  moneda: 'USD';
  fecha: string;
}

@Injectable()
export class SunatProvider {
  constructor(private readonly config: ConfigService) {}

  async fetchQuote(): Promise<SunatQuote> {
    const endpoint = this.config.get<string>(
      'SUNAT_URL',
      'https://api.apis.net.pe/v1/tipo-cambio-sunat',
    );
    let response: Response;
    try {
      response = await fetch(endpoint, { signal: AbortSignal.timeout(5_000) });
    } catch {
      throw new ServiceUnavailableException(
        'No se pudo consultar el tipo de cambio.',
      );
    }
    if (!response.ok) {
      throw new ServiceUnavailableException(
        'El proveedor de tipo de cambio no respondió correctamente.',
      );
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new ServiceUnavailableException(
        'El proveedor devolvió una respuesta inválida.',
      );
    }
    if (!isSunatPayload(data)) {
      throw new ServiceUnavailableException(
        'La respuesta del proveedor no tiene el formato esperado.',
      );
    }

    const compra = new Decimal(String(data.compra));
    const venta = new Decimal(String(data.venta));
    if (
      !compra.isFinite() ||
      !venta.isFinite() ||
      !compra.gt(0) ||
      !venta.gt(0)
    ) {
      throw new ServiceUnavailableException(
        'El proveedor devolvió un tipo de cambio inválido.',
      );
    }
    return {
      compra,
      venta,
      origen: 'SUNAT',
      moneda: 'USD',
      fecha: data.fecha,
    };
  }
}

function isSunatPayload(value: unknown): value is {
  compra: number;
  venta: number;
  origen: 'SUNAT';
  moneda: 'USD';
  fecha: string;
} {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Record<string, unknown>;
  return (
    typeof data.compra === 'number' &&
    typeof data.venta === 'number' &&
    data.origen === 'SUNAT' &&
    data.moneda === 'USD' &&
    typeof data.fecha === 'string' &&
    isValidDateOnly(data.fecha)
  );
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
