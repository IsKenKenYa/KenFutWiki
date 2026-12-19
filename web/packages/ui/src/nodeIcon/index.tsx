'use client';

import { Box, SxProps, Theme } from '@mui/material';
import React from 'react';
import {
  formatIconifyValue as formatIconifyValueRaw,
  getIconifySvgUrl as getIconifySvgUrlRaw,
  parseIconifyValue as parseIconifyValueRaw,
} from './parse.mjs';

export interface ParsedIconifyValue {
  prefix: string;
  name: string;
}

export function parseIconifyValue(
  value?: string | null,
): ParsedIconifyValue | null {
  return parseIconifyValueRaw(value) as ParsedIconifyValue | null;
}

export function formatIconifyValue(prefix: string, name: string): string {
  return formatIconifyValueRaw(prefix, name);
}

export function getIconifySvgUrl(prefix: string, name: string): string {
  return getIconifySvgUrlRaw(prefix, name);
}

export interface NodeIconProps {
  value: string;
  size?: number;
  sx?: SxProps<Theme>;
}

/**
 * 统一渲染节点图标：兼容原生 Emoji 与开源图标库（icon:<prefix>:<name>）。
 * 开源图标通过 CSS mask-image 引用 SVG，天然隔离脚本并自动适配明暗主题文字色。
 */
const NodeIcon: React.FC<NodeIconProps> = ({ value, size = 16, sx }) => {
  const parsed = parseIconifyValue(value);
  if (!parsed) {
    return (
      <Box
        component='span'
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: size,
          lineHeight: 1,
          flexShrink: 0,
          ...sx,
        }}
      >
        {value}
      </Box>
    );
  }

  const url = getIconifySvgUrl(parsed.prefix, parsed.name);
  return (
    <Box
      component='span'
      role='img'
      aria-label={`${parsed.prefix}:${parsed.name}`}
      sx={{
        display: 'inline-block',
        width: size,
        height: size,
        flexShrink: 0,
        backgroundColor: 'currentColor',
        maskImage: `url("${url}")`,
        WebkitMaskImage: `url("${url}")`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        ...sx,
      }}
    />
  );
};

export default NodeIcon;
