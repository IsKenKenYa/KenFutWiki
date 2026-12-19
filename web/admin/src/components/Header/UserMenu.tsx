import { ignorePasswordAutofill } from '@/constant/autofill';
import { putApiV1UserResetPassword } from '@/request/User';
import { ConstsUserRole } from '@/request/types';
import { useAppSelector } from '@/store';
import { message, Modal } from '@ctzhian/ui';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import LockResetOutlinedIcon from '@mui/icons-material/LockResetOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import {
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
} from '@mui/material';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

type ChangePasswordForm = {
  newPassword: string;
  confirmPassword: string;
};

const UserMenu = () => {
  const { t } = useTranslation();
  const { user } = useAppSelector(state => state.config);
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordForm>({
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  if (!user?.id) return null;

  const isDefaultAdmin = user.account === 'admin';
  const roleLabel =
    user.role === ConstsUserRole.UserRoleAdmin
      ? t('member.roleAdmin')
      : t('member.roleUser');
  const newPasswordValue = watch('newPassword');

  const closeModal = () => {
    setModalOpen(false);
    setShowNewPwd(false);
    setShowConfirmPwd(false);
    reset();
  };

  const onSubmit = (data: ChangePasswordForm) => {
    if (!user.id) return;
    setLoading(true);
    putApiV1UserResetPassword({
      id: user.id,
      new_password: data.newPassword,
    })
      .then(() => {
        message.success(t('member.passwordChanged'));
        closeModal();
      })
      .catch(() => {
        // httpClient 响应拦截器已弹出具体错误信息
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const changePwdItem = (
    <MenuItem
      disabled={isDefaultAdmin}
      onClick={() => {
        setAnchor(null);
        setModalOpen(true);
      }}
    >
      <ListItemIcon>
        <LockResetOutlinedIcon fontSize='small' />
      </ListItemIcon>
      {t('member.changePassword')}
    </MenuItem>
  );

  return (
    <>
      <Button
        size='small'
        onClick={e => setAnchor(e.currentTarget)}
        startIcon={<AccountCircleOutlinedIcon sx={{ fontSize: 18 }} />}
        sx={{
          bgcolor: 'background.paper',
          color: 'text.primary',
          textTransform: 'none',
          maxWidth: 160,
          '&:hover': {
            bgcolor: 'background.paper',
            color: 'primary.main',
          },
        }}
      >
        <Box
          component='span'
          sx={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {user.account}
        </Box>
      </Button>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        slotProps={{
          paper: {
            sx: { minWidth: 180 },
          },
        }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Box sx={{ fontSize: 14, fontWeight: 600, color: 'text.primary' }}>
            {user.account}
          </Box>
          <Box sx={{ fontSize: 12, color: 'text.secondary' }}>{roleLabel}</Box>
        </Box>
        <Divider sx={{ my: 0.5 }} />
        {isDefaultAdmin ? (
          <Tooltip
            arrow
            placement='left'
            slotProps={{
              tooltip: {
                sx: { maxWidth: 'none' },
              },
            }}
            title={
              <Box>
                <Stack
                  direction='row'
                  alignItems='center'
                  gap={1}
                  sx={{ mb: 0.5, whiteSpace: 'nowrap' }}
                >
                  {t('member.adminEnvPrefix')}
                  <Box
                    component='span'
                    sx={{
                      fontWeight: 700,
                      bgcolor: 'background.paper',
                      px: 1,
                      borderRadius: '4px',
                      color: 'text.primary',
                    }}
                  >
                    .env
                  </Box>
                  {t('member.adminEnvField')}
                  <Box
                    component='span'
                    sx={{
                      fontWeight: 700,
                      bgcolor: 'background.paper',
                      px: 1,
                      borderRadius: '4px',
                      color: 'text.primary',
                    }}
                  >
                    ADMIN_PASSWORD
                  </Box>
                  {t('member.adminEnvSuffix')}
                </Stack>
                <Stack direction='row' alignItems='center' gap={1}>
                  {t('member.adminEnvRun')}
                  <Box
                    component='span'
                    sx={{
                      fontWeight: 700,
                      bgcolor: 'background.paper',
                      px: 1,
                      borderRadius: '4px',
                      color: 'text.primary',
                    }}
                  >
                    docker compose up -d
                  </Box>
                  {t('member.adminEnvEffect')}
                </Stack>
              </Box>
            }
          >
            <Box>{changePwdItem}</Box>
          </Tooltip>
        ) : (
          changePwdItem
        )}
      </Menu>

      <Modal
        title={t('member.changeTitle')}
        open={modalOpen}
        onOk={handleSubmit(onSubmit)}
        onCancel={closeModal}
        okButtonProps={{ loading }}
      >
        <Box sx={{ fontSize: 14, lineHeight: '32px' }}>
          {t('member.accountLabel')}
        </Box>
        <Box
          sx={{
            lineHeight: '36px',
            bgcolor: 'background.paper3',
            px: '14px',
            borderRadius: '10px',
            fontSize: 14,
            fontWeight: 700,
            cursor: 'not-allowed',
          }}
        >
          {user.account}
        </Box>

        <Box sx={{ fontSize: 14, lineHeight: '32px', mt: 2, mb: 0.5 }}>
          {t('member.newPassword')}{' '}
          <Box component='span' sx={{ color: 'error.main' }}>
            *
          </Box>
        </Box>
        <Controller
          control={control}
          name='newPassword'
          rules={{
            required: {
              value: true,
              message: t('member.passwordRequired'),
            },
            minLength: {
              value: 8,
              message: t('member.passwordMinLength'),
            },
          }}
          render={({ field }) => (
            <TextField
              {...field}
              fullWidth
              autoFocus
              size='small'
              type={showNewPwd ? 'text' : 'password'}
              placeholder={t('header.newPasswordPlaceholder')}
              error={!!errors.newPassword}
              helperText={errors.newPassword?.message}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position='end'>
                      <IconButton
                        size='small'
                        edge='end'
                        onClick={() => setShowNewPwd(prev => !prev)}
                      >
                        {showNewPwd ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
                htmlInput: {
                  ...ignorePasswordAutofill,
                  name: 'kfw-new-password',
                },
              }}
            />
          )}
        />

        <Box sx={{ fontSize: 14, lineHeight: '32px', mt: 2, mb: 0.5 }}>
          {t('header.confirmPassword')}{' '}
          <Box component='span' sx={{ color: 'error.main' }}>
            *
          </Box>
        </Box>
        <Controller
          control={control}
          name='confirmPassword'
          rules={{
            required: {
              value: true,
              message: t('header.confirmPasswordRequired'),
            },
            validate: value =>
              value === newPasswordValue || t('header.passwordMismatch'),
          }}
          render={({ field }) => (
            <TextField
              {...field}
              fullWidth
              size='small'
              type={showConfirmPwd ? 'text' : 'password'}
              placeholder={t('header.confirmPasswordPlaceholder')}
              error={!!errors.confirmPassword}
              helperText={errors.confirmPassword?.message}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position='end'>
                      <IconButton
                        size='small'
                        edge='end'
                        onClick={() => setShowConfirmPwd(prev => !prev)}
                      >
                        {showConfirmPwd ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
                htmlInput: {
                  ...ignorePasswordAutofill,
                  name: 'kfw-confirm-password',
                },
              }}
            />
          )}
        />
      </Modal>
    </>
  );
};

export default UserMenu;
