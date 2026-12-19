import { VersionCanUse } from '@/components/VersionMask';
import { BUSINESS_VERSION_PERMISSION } from '@/constant/version';
import { Form, FormItem } from '@/pages/setting/component/Common';
import { putApiV1NavPermission } from '@/request/navPermission';
import { getApiProV1AuthGroupList } from '@/request/pro/AuthGroup';
import type { GithubComChaitinPandaWikiProApiAuthV1AuthGroupListItem } from '@/request/pro/types';
import { ConstsNodeAccessPerm, type V1NavListResp } from '@/request/types';
import { useAppSelector } from '@/store';
import { message, Modal } from '@ctzhian/ui';
import {
  Autocomplete,
  Box,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

interface NavPermissionModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  nav: V1NavListResp | null;
  kb_id: string;
}

type FormValues = {
  answerable: ConstsNodeAccessPerm | '';
  visitable: ConstsNodeAccessPerm | '';
  visible: ConstsNodeAccessPerm | '';
  answerable_groups: GithubComChaitinPandaWikiProApiAuthV1AuthGroupListItem[];
  visitable_groups: GithubComChaitinPandaWikiProApiAuthV1AuthGroupListItem[];
  visible_groups: GithubComChaitinPandaWikiProApiAuthV1AuthGroupListItem[];
};

const DEFAULT_VALUES: FormValues = {
  answerable: '',
  visitable: '',
  visible: '',
  answerable_groups: [],
  visitable_groups: [],
  visible_groups: [],
};

const NavPermissionModal = ({
  open,
  onClose,
  onSuccess,
  nav,
  kb_id,
}: NavPermissionModalProps) => {
  const { t } = useTranslation();
  const { license } = useAppSelector(state => state.config);
  const [loading, setLoading] = useState(false);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [groupsLoadError, setGroupsLoadError] = useState(false);
  const [userGroups, setUserGroups] = useState<
    GithubComChaitinPandaWikiProApiAuthV1AuthGroupListItem[]
  >([]);

  const isBusiness = useMemo(
    () =>
      license.edition !== undefined &&
      BUSINESS_VERSION_PERMISSION.includes(license.edition),
    [license.edition],
  );

  const permOptions = useMemo(
    () => [
      {
        label: t('perm.fullOpen'),
        value: ConstsNodeAccessPerm.NodeAccessPermOpen,
      },
      {
        label: (
          <Stack direction='row' alignItems='center'>
            <span>{t('perm.partialOpen')}</span>
            <VersionCanUse permission={BUSINESS_VERSION_PERMISSION} />
          </Stack>
        ),
        value: ConstsNodeAccessPerm.NodeAccessPermPartial,
      },
      {
        label: t('perm.fullClosed'),
        value: ConstsNodeAccessPerm.NodeAccessPermClosed,
      },
    ],
    [t],
  );

  const { control, handleSubmit, reset, watch } = useForm<FormValues>({
    defaultValues: DEFAULT_VALUES,
  });

  const watchAnswerable = watch('answerable');
  const watchVisitable = watch('visitable');
  const watchVisible = watch('visible');

  useEffect(() => {
    if (!open) {
      reset(DEFAULT_VALUES);
      setGroupsLoadError(false);
      return;
    }
    if (!kb_id || !isBusiness) return;

    let cancelled = false;
    setGroupsLoading(true);
    setGroupsLoadError(false);
    getApiProV1AuthGroupList({
      kb_id,
      page: 1,
      per_page: 9999,
    })
      .then(res => {
        if (!cancelled) {
          setUserGroups(res.list || []);
        }
      })
      .catch(() => {
        // httpClient 拦截器已统一弹出错误提示
        if (!cancelled) {
          setUserGroups([]);
          setGroupsLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setGroupsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, kb_id, isBusiness, reset]);

  const hasPartialSelection =
    watchAnswerable === ConstsNodeAccessPerm.NodeAccessPermPartial ||
    watchVisitable === ConstsNodeAccessPerm.NodeAccessPermPartial ||
    watchVisible === ConstsNodeAccessPerm.NodeAccessPermPartial;

  const canSubmit =
    Boolean(watchAnswerable && watchVisitable && watchVisible) &&
    !(hasPartialSelection && (groupsLoading || groupsLoadError));

  const toGroupIDs = (
    perm: ConstsNodeAccessPerm | '',
    items: GithubComChaitinPandaWikiProApiAuthV1AuthGroupListItem[],
  ) =>
    perm === ConstsNodeAccessPerm.NodeAccessPermPartial
      ? items
          .map(item => item.id)
          .filter((id): id is number => typeof id === 'number' && id > 0)
      : [];

  const onSubmit = handleSubmit(async values => {
    if (
      !nav?.id ||
      !kb_id ||
      !values.answerable ||
      !values.visitable ||
      !values.visible ||
      (hasPartialSelection && (groupsLoading || groupsLoadError))
    ) {
      return;
    }
    setLoading(true);
    try {
      const res = await putApiV1NavPermission({
        kb_id,
        nav_id: nav.id,
        permissions: {
          answerable: values.answerable,
          visitable: values.visitable,
          visible: values.visible,
        },
        answerable_groups: isBusiness
          ? toGroupIDs(values.answerable, values.answerable_groups)
          : undefined,
        visitable_groups: isBusiness
          ? toGroupIDs(values.visitable, values.visitable_groups)
          : undefined,
        visible_groups: isBusiness
          ? toGroupIDs(values.visible, values.visible_groups)
          : undefined,
      });
      message.success(
        t('nav.batchPermissionsSuccess', { count: res?.updated_count ?? 0 }),
      );
      onSuccess();
    } catch {
      // httpClient 拦截器已统一弹出错误提示
    } finally {
      setLoading(false);
    }
  });

  const renderDimension = (
    fieldName: 'answerable' | 'visitable' | 'visible',
    groupsFieldName:
      | 'answerable_groups'
      | 'visitable_groups'
      | 'visible_groups',
    currentPerm: ConstsNodeAccessPerm | '',
    labelKey: string,
    placeholderKey: string,
  ) => (
    <>
      <FormItem label={t(labelKey)}>
        <Controller
          name={fieldName}
          control={control}
          render={({ field }) => (
            <RadioGroup row {...field} sx={{ gap: 2 }}>
              {permOptions.map(option => (
                <FormControlLabel
                  key={option.value}
                  value={option.value}
                  control={<Radio size='small' />}
                  label={option.label}
                  disabled={
                    !isBusiness &&
                    option.value === ConstsNodeAccessPerm.NodeAccessPermPartial
                  }
                />
              ))}
            </RadioGroup>
          )}
        />
      </FormItem>
      {currentPerm === ConstsNodeAccessPerm.NodeAccessPermPartial && (
        <FormItem label=' '>
          <Controller
            name={groupsFieldName}
            control={control}
            render={({ field }) => (
              <Autocomplete
                {...field}
                fullWidth
                multiple
                loading={groupsLoading}
                options={userGroups}
                noOptionsText={t('nav.batchPermissionsNoGroups')}
                getOptionLabel={option => option.path || option.name || ''}
                onChange={(_, value) => field.onChange(value)}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={params => (
                  <TextField {...params} placeholder={t(placeholderKey)} />
                )}
              />
            )}
          />
        </FormItem>
      )}
    </>
  );

  return (
    <Modal
      title={t('nav.batchPermissionsTitle')}
      open={open}
      width={680}
      onCancel={onClose}
      onOk={onSubmit}
      okButtonProps={{ loading, disabled: !canSubmit }}
    >
      <Box sx={{ fontSize: 14, color: 'text.secondary', mb: 2 }}>
        {t('nav.batchPermissionsDesc', {
          name: nav?.name || t('doc.untitled'),
        })}
      </Box>
      <Form labelWidth={100} gap={3}>
        {renderDimension(
          'answerable',
          'answerable_groups',
          watchAnswerable,
          'doc.properties.answerable',
          'doc.properties.answerableGroups',
        )}
        {renderDimension(
          'visitable',
          'visitable_groups',
          watchVisitable,
          'doc.properties.visitable',
          'doc.properties.visitableGroups',
        )}
        {renderDimension(
          'visible',
          'visible_groups',
          watchVisible,
          'doc.properties.visible',
          'doc.properties.visibleGroups',
        )}
      </Form>
    </Modal>
  );
};

export default NavPermissionModal;
