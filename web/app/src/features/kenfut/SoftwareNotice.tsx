'use client';

import { alpha, Box, Divider, Link, Stack } from '@mui/material';
import { useTranslations } from 'next-intl';

const sourceURL =
  process.env.NEXT_PUBLIC_SOURCE_URL ||
  'https://github.com/IsKenKenYa/KenFutWiki';

const linkSx = {
  color: 'inherit',
  textDecoration: 'none',
  transition: 'color 150ms ease',
  '&:hover': {
    color: 'text.primary',
    textDecoration: 'underline',
    textUnderlineOffset: '3px',
  },
};

export default function SoftwareNotice({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const t = useTranslations('notice');
  const content = (
    <Stack
      direction='row'
      justifyContent='center'
      alignItems='center'
      columnGap={1.5}
      rowGap={0.5}
      flexWrap='wrap'
      aria-label={embedded ? t('softwareLicense') : undefined}
      sx={{
        fontSize: '13px',
        lineHeight: '20px',
        color: theme => alpha(theme.palette.text.primary, 0.56),
        ...(!embedded && {
          maxInlineSize: 1200,
          marginInline: 'auto',
        }),
      }}
    >
      <Link
        href={sourceURL}
        target='_blank'
        rel='noopener noreferrer'
        sx={linkSx}
      >
        {t('versionSource')}
      </Link>
      <Divider
        orientation='vertical'
        flexItem
        sx={theme => ({
          display: { xs: 'none', sm: 'block' },
          my: 0.375,
          borderColor: alpha(theme.palette.text.primary, 0.14),
        })}
      />
      <Link
        href='https://www.gnu.org/licenses/agpl-3.0.html'
        target='_blank'
        rel='noopener noreferrer'
        sx={linkSx}
      >
        AGPL-3.0
      </Link>
      <Divider
        orientation='vertical'
        flexItem
        sx={theme => ({
          display: { xs: 'none', sm: 'block' },
          my: 0.375,
          borderColor: alpha(theme.palette.text.primary, 0.14),
        })}
      />
      <Link
        href='https://github.com/chaitin/PandaWiki'
        target='_blank'
        rel='noopener noreferrer'
        sx={linkSx}
      >
        {t('upstream')}
      </Link>
    </Stack>
  );

  if (embedded) return content;

  return (
    <Box
      component='aside'
      aria-label={t('softwareLicense')}
      sx={theme => ({
        paddingInline: { xs: 2, sm: 5 },
        paddingBlock: 2,
        bgcolor: alpha(theme.palette.text.primary, 0.025),
        borderTop: '1px solid',
        borderColor: 'divider',
        textAlign: 'center',
      })}
    >
      {content}
    </Box>
  );
}
