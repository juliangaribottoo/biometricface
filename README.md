# Nova Bank — MVP Fintech

MVP de banca digital construido con Next.js 14 (App Router), TypeScript,
Tailwind CSS, React Hook Form + Zod y Framer Motion.

## Instalación

```bash
npm install
npm run dev
```

Abrí http://localhost:3000

## Flujo de la demo

1. Registrate con un email y contraseña fuerte (se valida en tiempo real).
2. Vas a caer en el Dashboard con un saldo inicial simulado de $250.000
   y 5 movimientos de ejemplo.
3. Tocá "Préstamo" en los accesos directos para entrar al simulador,
   mové los sliders de monto y plazo, y confirmá la solicitud: el monto
   se acredita al instante y vas a ver el nuevo movimiento en el inicio.

Todo el "backend" corre simulado sobre localStorage (ver `lib/store.ts`),
así que los datos persisten entre recargas del navegador pero son
exclusivos de ese navegador/dispositivo.
