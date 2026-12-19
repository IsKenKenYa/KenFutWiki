package pg

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"

	"gorm.io/gorm"

	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
)

func TestNormalizeAuthGroupIDs(t *testing.T) {
	if got := normalizeAuthGroupIDs(nil); got != nil {
		t.Fatalf("expected nil for nil input, got %#v", got)
	}
	got := normalizeAuthGroupIDs([]int{0, -1, 3, 2, 3, 5, 2})
	want := []int{3, 2, 5}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %#v, want %#v", got, want)
	}
}

func TestUpdatePermissionsByNavIDAtomic(t *testing.T) {
	db := contentTestDB(t)
	ctx := context.Background()
	if err := db.AutoMigrate(&domain.Nav{}, &domain.AuthGroup{}, &domain.Node{}, &domain.NodeAuthGroup{}); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	now := time.Now()
	if err := db.Create(&[]domain.Nav{
		{ID: "nav-1", KbID: "kb-1", Name: "目录一", Position: 1, CreatedAt: now, UpdatedAt: now},
		{ID: "nav-2", KbID: "kb-1", Name: "空目录", Position: 2, CreatedAt: now, UpdatedAt: now},
		{ID: "nav-other", KbID: "kb-2", Name: "其他库目录", Position: 1, CreatedAt: now, UpdatedAt: now},
	}).Error; err != nil {
		t.Fatalf("seed navs: %v", err)
	}
	groups := []domain.AuthGroup{
		{ID: 1, KbID: "kb-1", Name: "研发组", Position: 1, SourceType: consts.SourceTypeOAuth, CreatedAt: now, UpdatedAt: now},
		{ID: 2, KbID: "kb-2", Name: "他库组", Position: 1, SourceType: consts.SourceTypeOAuth, CreatedAt: now, UpdatedAt: now},
	}
	if err := db.Create(&groups).Error; err != nil {
		t.Fatalf("seed groups: %v", err)
	}
	if err := db.Create(&[]domain.Node{
		{ID: "n1", KBID: "kb-1", NavId: "nav-1", Name: "文档1", Type: domain.NodeTypeDocument, Status: domain.NodeStatusUnreleased, Permissions: domain.NodePermissions{Answerable: consts.NodeAccessPermOpen, Visitable: consts.NodeAccessPermOpen, Visible: consts.NodeAccessPermOpen}, CreatedAt: now, UpdatedAt: now},
		{ID: "n2", KBID: "kb-1", NavId: "nav-1", Name: "文档2", Type: domain.NodeTypeDocument, Status: domain.NodeStatusUnreleased, Permissions: domain.NodePermissions{Answerable: consts.NodeAccessPermOpen, Visitable: consts.NodeAccessPermOpen, Visible: consts.NodeAccessPermOpen}, CreatedAt: now, UpdatedAt: now},
		{ID: "n3", KBID: "kb-2", NavId: "nav-other", Name: "他库文档", Type: domain.NodeTypeDocument, Status: domain.NodeStatusUnreleased, Permissions: domain.NodePermissions{Answerable: consts.NodeAccessPermOpen, Visitable: consts.NodeAccessPermOpen, Visible: consts.NodeAccessPermOpen}, CreatedAt: now, UpdatedAt: now},
	}).Error; err != nil {
		t.Fatalf("seed nodes: %v", err)
	}

	repo := &NodeRepository{db: db}
	targetPerms := domain.NodePermissions{
		Answerable: consts.NodeAccessPermPartial,
		Visitable:  consts.NodeAccessPermOpen,
		Visible:    consts.NodeAccessPermClosed,
	}

	if _, err := repo.UpdatePermissionsByNavID(ctx, "kb-1", "nav-other", targetPerms, nil); !errors.Is(err, gorm.ErrRecordNotFound) {
		t.Fatalf("expected ErrRecordNotFound for mismatched kb/nav, got %v", err)
	}

	if _, err := repo.UpdatePermissionsByNavID(ctx, "kb-1", "nav-1", targetPerms, map[consts.NodePermName][]int{
		consts.NodePermNameAnswerable: {1, 2},
	}); !errors.Is(err, domain.ErrPermissionDenied) {
		t.Fatalf("expected ErrPermissionDenied for cross-kb auth group, got %v", err)
	}

	emptyIDs, err := repo.UpdatePermissionsByNavID(ctx, "kb-1", "nav-2", targetPerms, nil)
	if err != nil || len(emptyIDs) != 0 {
		t.Fatalf("expected empty success for nav-2, got ids=%v err=%v", emptyIDs, err)
	}

	updatedIDs, err := repo.UpdatePermissionsByNavID(ctx, "kb-1", "nav-1", targetPerms, map[consts.NodePermName][]int{
		consts.NodePermNameAnswerable: {1, 1},
		consts.NodePermNameVisitable:  {},
		consts.NodePermNameVisible:    {},
	})
	if err != nil || len(updatedIDs) != 2 {
		t.Fatalf("expected 2 updated nodes, got ids=%v err=%v", updatedIDs, err)
	}

	var n1, n3 domain.Node
	if err := db.First(&n1, "id = ?", "n1").Error; err != nil {
		t.Fatal(err)
	}
	if err := db.First(&n3, "id = ?", "n3").Error; err != nil {
		t.Fatal(err)
	}
	if n1.Permissions != targetPerms {
		t.Fatalf("n1 permissions mismatch: %#v", n1.Permissions)
	}
	if n3.Permissions.Visible != consts.NodeAccessPermOpen {
		t.Fatalf("other kb node was modified: %#v", n3.Permissions)
	}

	var groupRows []domain.NodeAuthGroup
	if err := db.Find(&groupRows).Error; err != nil {
		t.Fatal(err)
	}
	if len(groupRows) != 2 {
		t.Fatalf("expected 2 deduplicated node_auth_groups rows, got %d", len(groupRows))
	}
}
