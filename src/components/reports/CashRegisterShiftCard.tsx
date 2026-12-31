"use client";

import { ShiftReport } from "@/lib/services/reporting-service";
import type { CashShiftRecord } from "@/types";
import { formatCurrency, formatDatePeru } from "@/lib/utils";
import {
  Coins,
  Smartphone,
  CreditCard,
  Store,
  Truck,
  FileText,
  UserCheck,
  DollarSign,
  Landmark,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface CashRegisterShiftCardProps {
  report: ShiftReport;
  cashShifts?: CashShiftRecord[];
}

export function CashRegisterShiftCard({
  report,
  cashShifts = [],
}: CashRegisterShiftCardProps) {
  return (
    <div className="space-y-6">
      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Sales */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Venta Total Periodo
            </span>
            <p className="text-2xl font-black text-slate-900 mt-0.5 font-mono">
              {formatCurrency(report.totalSales)}
            </p>
            <span className="text-[11px] text-slate-400">
              {report.totalOrdersCount} órdenes cobradas
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        {/* Cash in drawer */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Efectivo en Gaveta
            </span>
            <p className="text-2xl font-black text-emerald-800 mt-0.5 font-mono">
              {formatCurrency(report.cashNetInDrawer)}
            </p>
            <span className="text-[11px] text-emerald-700 font-medium font-mono">
              Recibido: {formatCurrency(report.cashReceived)} • Vueltos: {formatCurrency(report.cashChangeGiven)}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Coins className="w-5 h-5" />
          </div>
        </div>

        {/* Digital Wallets (Yape/Plin) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Billeteras (Yape / Plin)
            </span>
            <p className="text-2xl font-black text-purple-800 mt-0.5 font-mono">
              {formatCurrency(report.yapePlinTotal)}
            </p>
            <span className="text-[11px] text-slate-400">
              Transferencias directas
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200">
            <Smartphone className="w-5 h-5" />
          </div>
        </div>

        {/* POS Cards */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Tarjetas & Bancos
            </span>
            <p className="text-2xl font-black text-blue-800 mt-0.5 font-mono">
              {formatCurrency(report.cardTotal + report.bankTransferTotal)}
            </p>
            <span className="text-[11px] text-slate-500 font-mono">
              POS: {formatCurrency(report.cardTotal)} • Transf: {formatCurrency(report.bankTransferTotal)}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
            {report.bankTransferTotal > report.cardTotal ? (
              <Landmark className="w-5 h-5" />
            ) : (
              <CreditCard className="w-5 h-5" />
            )}
          </div>
        </div>
      </div>

      {/* Deep Dive Breakdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Shift & Cashier Meta */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 pb-2 border-b border-slate-100">
            <UserCheck className="w-4 h-4 text-amber-600" />
            <span>Datos del Turno & Cajero</span>
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Cajero Responsable:</span>
              <span className="font-bold text-slate-900">{report.cashierName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Turno Operativo:</span>
              <span className="font-semibold text-slate-800">{report.shiftName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Fecha de Cierre:</span>
              <span className="font-mono text-slate-800">{formatDatePeru(report.shiftDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estado de Caja:</span>
              {report.totalOrdersCount === 0 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                  Sin movimientos
                </span>
              ) : Math.abs(
                  report.cashNetInDrawer +
                    report.yapePlinTotal +
                    report.cardTotal +
                    report.bankTransferTotal -
                    report.totalSales
                ) < 0.02 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Cuadrado / Conforme
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  Revisar diferencia
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Channels Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 pb-2 border-b border-slate-100">
            <Store className="w-4 h-4 text-blue-600" />
            <span>Ventas por Canal</span>
          </h3>

          <div className="space-y-3 text-xs">
            {/* POS */}
            <div>
              <div className="flex justify-between font-bold text-slate-800 mb-1">
                <span className="flex items-center gap-1">
                  <Store className="w-3.5 h-3.5 text-amber-600" />
                  <span>Mostrador Tienda Física (POS):</span>
                </span>
                <span className="font-mono">{formatCurrency(report.totalPosSales)}</span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-amber-500 h-full rounded-full"
                  style={{
                    width: `${report.totalSales > 0 ? (report.totalPosSales / report.totalSales) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            {/* Delivery */}
            <div>
              <div className="flex justify-between font-bold text-slate-800 mb-1">
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-purple-600" />
                  <span>Pedidos a Domicilio (Delivery):</span>
                </span>
                <span className="font-mono">{formatCurrency(report.totalDeliverySales)}</span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-purple-600 h-full rounded-full"
                  style={{
                    width: `${report.totalSales > 0 ? (report.totalDeliverySales / report.totalSales) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Receipts Types Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 pb-2 border-b border-slate-100">
            <FileText className="w-4 h-4 text-rose-600" />
            <span>Comprobantes Emitidos</span>
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Tickets de Venta Simples:</span>
              <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                {report.ticketsCount} docs
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Boletas de Venta:</span>
              <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                {report.boletasCount} docs
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Facturas con RUC:</span>
              <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                {report.facturasCount} docs
              </span>
            </div>
            <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-slate-900">
              <span>Total Comprobantes:</span>
              <span className="font-mono">{report.totalReceiptsCount} emitidos</span>
            </div>
          </div>
        </div>
      </div>

      {/* Historial Formal de Aperturas y Arqueos de Caja */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wide">
              Historial de Turnos y Arqueos de Caja
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-semibold">
            {cashShifts.length} {cashShifts.length === 1 ? "turno registrado" : "turnos registrados"}
          </span>
        </div>

        {cashShifts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aún no se han registrado aperturas o cierres de caja en este entorno. Abre tu primer turno desde <strong>/pos</strong>.
          </div>
        ) : (
          <>
            {/* Mobile Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-200">
              {cashShifts.map((shift) => {
                const diff = shift.cash_difference ?? 0;
                return (
                  <div key={shift.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{shift.cashier_name}</span>
                      {shift.status === "open" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Abierto
                        </span>
                      ) : diff === 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Cuadrado
                        </span>
                      ) : diff > 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-900 border border-sky-200 font-mono">
                          Sobrante +{formatCurrency(diff)}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200 font-mono">
                          Faltante {formatCurrency(diff)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Inicio: {formatDatePeru(shift.opened_at)}
                      {shift.closed_at ? ` • Cierre: ${formatDatePeru(shift.closed_at)}` : ""}
                    </p>
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Fondo</span>
                        <span className="font-mono font-bold text-slate-900">{formatCurrency(shift.opening_cash)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Esperado</span>
                        <span className="font-mono font-bold text-amber-800">{formatCurrency(shift.expected_cash)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Contado</span>
                        <span className="font-mono font-black text-slate-900">
                          {shift.counted_cash !== null ? formatCurrency(shift.counted_cash) : "—"}
                        </span>
                      </div>
                    </div>
                    {shift.closing_notes && (
                      <p className="text-[11px] text-slate-500 italic">Nota: {shift.closing_notes}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Cajero</th>
                    <th className="py-2.5 px-3">Apertura / Cierre (Perú)</th>
                    <th className="py-2.5 px-3 text-right">Fondo Inicial</th>
                    <th className="py-2.5 px-3 text-right">Efectivo Neto</th>
                    <th className="py-2.5 px-3 text-right">Esperado</th>
                    <th className="py-2.5 px-3 text-right">Contado</th>
                    <th className="py-2.5 px-4 text-center">Diferencia / Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {cashShifts.map((shift) => {
                    const diff = shift.cash_difference ?? 0;
                    return (
                      <tr key={shift.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-bold text-slate-900">
                          {shift.cashier_name}
                          <span className="block text-[10px] font-normal text-slate-500">
                            {shift.orders_count} {shift.orders_count === 1 ? "venta" : "ventas"} POS
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600">
                          <span className="block font-medium">{formatDatePeru(shift.opened_at)}</span>
                          <span className="block text-slate-400">
                            {shift.closed_at ? `Cierre: ${formatDatePeru(shift.closed_at)}` : "En curso..."}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(shift.opening_cash)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700 font-semibold">
                          {formatCurrency(shift.sales_cash_net)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {formatCurrency(shift.expected_cash)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                          {shift.counted_cash !== null ? formatCurrency(shift.counted_cash) : "—"}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          {shift.status === "open" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              Turno Abierto
                            </span>
                          ) : diff === 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Cuadrado
                            </span>
                          ) : diff > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-900 border border-sky-200 font-mono">
                              <AlertCircle className="w-3 h-3" />
                              +{formatCurrency(diff)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200 font-mono">
                              <AlertCircle className="w-3 h-3" />
                              {formatCurrency(diff)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
