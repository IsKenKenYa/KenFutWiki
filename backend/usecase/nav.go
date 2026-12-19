package usecase

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/google/uuid"

	v1 "github.com/chaitin/panda-wiki/api/nav/v1"
	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/repo/mq"
	"github.com/chaitin/panda-wiki/repo/pg"
)

type NavUsecase struct {
	navRepo  *pg.NavRepository
	nodeRepo *pg.NodeRepository
	ragRepo  *mq.RAGRepository
	logger   *log.Logger
}

func NewNavUsecase(
	navRepo *pg.NavRepository,
	nodeRepo *pg.NodeRepository,
	ragRepo *mq.RAGRepository,
	logger *log.Logger,
) *NavUsecase {
	return &NavUsecase{
		navRepo:  navRepo,
		nodeRepo: nodeRepo,
		ragRepo:  ragRepo,
		logger:   logger.WithModule("usecase.nav"),
	}
}

func (u *NavUsecase) GetList(ctx context.Context, kbID string) ([]v1.NavListResp, error) {
	navs, err := u.navRepo.GetList(ctx, kbID)
	if err != nil {
		return nil, err
	}
	return navs, nil
}

func (u *NavUsecase) GetReleaseList(ctx context.Context, kbID string) ([]v1.NavListResp, error) {
	navs, err := u.navRepo.GetReleaseList(ctx, kbID)
	if err != nil {
		return nil, err
	}
	return navs, nil
}

func (u *NavUsecase) Add(ctx context.Context, req *v1.NavAddReq) (string, error) {
	if req.Position != nil && (*req.Position > domain.MaxPosition || *req.Position < 0) {
		return "", errors.New("specified position is out of range")
	}

	nav := &domain.Nav{
		ID:   uuid.New().String(),
		KbID: req.KbId,
		Name: req.Name,
	}

	if err := u.navRepo.Create(ctx, nav, req.Position); err != nil {
		return "", err
	}
	return nav.ID, nil
}

func (u *NavUsecase) Move(ctx context.Context, req *v1.NavMoveReq) error {
	return u.navRepo.Move(ctx, req.KbId, req.ID, req.PrevID, req.NextID)
}

func (u *NavUsecase) Delete(ctx context.Context, req *v1.NavDeleteReq) error {
	nodeIDs, err := u.nodeRepo.GetNodeIDsByNavId(ctx, req.KbId, req.ID)
	if err != nil {
		return err
	}

	if len(nodeIDs) > 0 {
		docIDs, err := u.nodeRepo.Delete(ctx, req.KbId, nodeIDs)
		if err != nil {
			return err
		}
		nodeVectorContentRequests := make([]*domain.NodeReleaseVectorRequest, 0)
		for _, docID := range docIDs {
			nodeVectorContentRequests = append(nodeVectorContentRequests, &domain.NodeReleaseVectorRequest{
				KBID:   req.KbId,
				DocID:  docID,
				Action: "delete",
			})
		}
		if err := u.ragRepo.AsyncUpdateNodeReleaseVector(ctx, nodeVectorContentRequests); err != nil {
			return err
		}
	}

	return u.navRepo.Delete(ctx, req.KbId, req.ID)
}

func (u *NavUsecase) Update(ctx context.Context, req *v1.NavUpdateReq) error {
	return u.navRepo.Update(ctx, req.KbId, req.ID, req.Name)
}

func isValidNodeAccessPerm(perm consts.NodeAccessPerm) bool {
	return perm == consts.NodeAccessPermOpen ||
		perm == consts.NodeAccessPermPartial ||
		perm == consts.NodeAccessPermClosed
}

func ValidateNavPermissionEdit(req *v1.NavPermissionEditReq, edition consts.LicenseEdition) error {
	if req == nil || req.Permissions == nil {
		return errors.New("permissions is required")
	}
	if !isValidNodeAccessPerm(req.Permissions.Answerable) ||
		!isValidNodeAccessPerm(req.Permissions.Visitable) ||
		!isValidNodeAccessPerm(req.Permissions.Visible) {
		return errors.New("invalid permission value")
	}
	if !slices.Contains([]consts.LicenseEdition{consts.LicenseEditionBusiness, consts.LicenseEditionEnterprise}, edition) {
		if req.Permissions.Answerable == consts.NodeAccessPermPartial ||
			req.Permissions.Visitable == consts.NodeAccessPermPartial ||
			req.Permissions.Visible == consts.NodeAccessPermPartial {
			return domain.ErrPermissionDenied
		}
		if req.AnswerableGroups != nil || req.VisitableGroups != nil || req.VisibleGroups != nil {
			return domain.ErrPermissionDenied
		}
	}
	return nil
}

func buildNavPermissionGroupUpdates(req *v1.NavPermissionEditReq, edition consts.LicenseEdition) map[consts.NodePermName][]int {
	if !slices.Contains([]consts.LicenseEdition{consts.LicenseEditionBusiness, consts.LicenseEditionEnterprise}, edition) {
		return nil
	}
	pick := func(perm consts.NodeAccessPerm, groups *[]int) []int {
		if perm != consts.NodeAccessPermPartial || groups == nil {
			return []int{}
		}
		return *groups
	}
	return map[consts.NodePermName][]int{
		consts.NodePermNameAnswerable: pick(req.Permissions.Answerable, req.AnswerableGroups),
		consts.NodePermNameVisitable:  pick(req.Permissions.Visitable, req.VisitableGroups),
		consts.NodePermNameVisible:    pick(req.Permissions.Visible, req.VisibleGroups),
	}
}

func (u *NavUsecase) UpdatePermissions(ctx context.Context, req *v1.NavPermissionEditReq, edition consts.LicenseEdition) (*v1.NavPermissionEditResp, error) {
	if err := ValidateNavPermissionEdit(req, edition); err != nil {
		return nil, err
	}
	groupUpdates := buildNavPermissionGroupUpdates(req, edition)
	nodeIDs, err := u.nodeRepo.UpdatePermissionsByNavID(ctx, req.KbId, req.NavId, *req.Permissions, groupUpdates)
	if err != nil {
		return nil, err
	}
	if len(nodeIDs) == 0 {
		return &v1.NavPermissionEditResp{UpdatedCount: 0}, nil
	}

	nodeReleases, err := u.nodeRepo.GetLatestNodeReleaseByNodeIDs(ctx, req.KbId, nodeIDs)
	if err != nil {
		return nil, fmt.Errorf("get latest node release failed: %w", err)
	}
	if len(nodeReleases) > 0 {
		vectorReqs := make([]*domain.NodeReleaseVectorRequest, 0, len(nodeReleases))
		for _, release := range nodeReleases {
			if release.DocID == "" {
				continue
			}
			vectorReqs = append(vectorReqs, &domain.NodeReleaseVectorRequest{
				KBID:   req.KbId,
				NodeID: release.NodeID,
				DocID:  release.DocID,
				Action: "update_group_ids",
			})
		}
		if len(vectorReqs) > 0 {
			if err := u.ragRepo.AsyncUpdateNodeReleaseVector(ctx, vectorReqs); err != nil {
				return nil, err
			}
		}
	}

	return &v1.NavPermissionEditResp{UpdatedCount: len(nodeIDs)}, nil
}
