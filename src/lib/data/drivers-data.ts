import { Profile } from "@/types";

export interface DeliveryDriver extends Profile {
  vehicle_plate: string;
  vehicle_type: string;
  is_available: boolean;
  current_orders_count: number;
}

export const ACTIVE_DRIVERS: DeliveryDriver[] = [
  {
    id: "driver-01",
    full_name: "Jorge Quispe M.",
    phone: "+51 954 321 987",
    role: "driver",
    is_active: true,
    vehicle_plate: "W1-4589",
    vehicle_type: "Moto Honda Wave 110",
    is_available: true,
    current_orders_count: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "driver-02",
    full_name: "Ronald Huamán T.",
    phone: "+51 964 887 766",
    role: "driver",
    is_active: true,
    vehicle_plate: "W2-9012",
    vehicle_type: "Moto Bajaj Pulsar 150",
    is_available: true,
    current_orders_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "driver-03",
    full_name: "Miguel Sánchez C.",
    phone: "+51 987 334 455",
    role: "driver",
    is_active: true,
    vehicle_plate: "W3-6734",
    vehicle_type: "Moto Yamaha FZ",
    is_available: false,
    current_orders_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];
