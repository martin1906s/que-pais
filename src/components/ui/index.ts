// Kit de interfaz compartido. Las pantallas usan estos componentes con propiedades;
// el diseño vive aquí y en las clases de src/index.css.
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './Button';
export { Chip, type ChipProps, type ChipTone } from './Chip';
export { IconButton, type IconButtonProps, type IconButtonVariant } from './IconButton';
export { Panel, type PanelProps, type PanelTone } from './Panel';
export { SegmentedControl, type SegmentedControlProps, type SegmentedOption } from './SegmentedControl';
export { contrastRatio, readableOn } from './color';
export { uiConfirm, uiTick } from './feedback';
export { HoldButton, type HoldButtonProps } from './HoldButton';
export { Modal, type ModalProps } from './Modal';
export { ProgressBar, type ProgressBarProps } from './ProgressBar';
export { Slider, type SliderProps } from './Slider';
export { Switch, type SwitchProps } from './Switch';
export { ArrowNavButton, type ArrowNavButtonProps } from './ArrowNavButton';
export { useSwipeDrag, type SwipeDirection, type UseSwipeDragOptions } from './useSwipeDrag';
export { useCountUp } from './useCountUp';
export { closeTopOverlay, hasOpenOverlay, useOverlay } from './overlayStack';
export { SkipButton, type SkipButtonProps } from './SkipButton';
