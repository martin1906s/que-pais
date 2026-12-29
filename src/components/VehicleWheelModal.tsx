import {
  Bike,
  Bus,
  Car,
  Flame,
  Footprints,
  Gauge,
  Plane,
  Ship,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import type { GtaVehicleChoice } from './GtaPhoneModal';
import { RadialWheel } from './ui/RadialWheel';

export interface VehicleWheelOption {
  id: GtaVehicleChoice;
  icon: LucideIcon;
  label: string;
  color: string;
}

export const VEHICLE_WHEEL_OPTIONS: readonly VehicleWheelOption[] = [
  { id: 'foot', icon: Footprints, label: 'A Pie', color: '#94A3B8' },
  { id: 'taxi', icon: Car, label: 'Taxi', color: '#FACC15' },
  { id: 'pickup', icon: Truck, label: '4x4', color: '#38BDF8' },
  { id: 'bus', icon: Bus, label: 'Bus', color: '#10B981' },
  { id: 'moto', icon: Gauge, label: 'Moto', color: '#F97316' },
  { id: 'bike', icon: Bike, label: 'Bici', color: '#22C55E' },
  { id: 'kart', icon: Flame, label: 'Madera', color: '#F59E0B' },
  { id: 'helicopter', icon: Plane, label: 'Heli', color: '#A855F7' },
  { id: 'boat', icon: Ship, label: 'Lancha', color: '#0EA5E9' },
];

interface VehicleWheelModalProps {
  open: boolean;
  current: GtaVehicleChoice;
  onSelect: (vehicle: GtaVehicleChoice) => void;
  onClose: () => void;
}

/** Rueda para elegir vehículo (misma rueda compartida que los gestos). */
export function VehicleWheelModal({ open, current, onSelect, onClose }: VehicleWheelModalProps) {
  return (
    <RadialWheel
      open={open}
      title="¿En qué nos vamos?"
      label="Selector radial de vehículos"
      options={VEHICLE_WHEEL_OPTIONS}
      current={current}
      onSelect={onSelect}
      onClose={onClose}
      radius={128}
      variant="plates"
    />
  );
}
