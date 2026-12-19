package usecase

import (
	"errors"
	"reflect"
	"testing"

	v1 "github.com/chaitin/panda-wiki/api/nav/v1"
	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
)

func TestValidateNavPermissionEdit(t *testing.T) {
	openPerms := &domain.NodePermissions{
		Answerable: consts.NodeAccessPermOpen,
		Visitable:  consts.NodeAccessPermOpen,
		Visible:    consts.NodeAccessPermOpen,
	}
	partialPerms := &domain.NodePermissions{
		Answerable: consts.NodeAccessPermPartial,
		Visitable:  consts.NodeAccessPermOpen,
		Visible:    consts.NodeAccessPermClosed,
	}
	groups := []int{1, 2}

	if err := ValidateNavPermissionEdit(nil, consts.LicenseEditionEnterprise); err == nil {
		t.Fatal("expected error for nil request")
	}
	if err := ValidateNavPermissionEdit(&v1.NavPermissionEditReq{KbId: "kb-1", NavId: "nav-1"}, consts.LicenseEditionEnterprise); err == nil {
		t.Fatal("expected error for nil permissions")
	}
	invalid := &v1.NavPermissionEditReq{
		KbId:  "kb-1",
		NavId: "nav-1",
		Permissions: &domain.NodePermissions{
			Answerable: "invalid",
			Visitable:  consts.NodeAccessPermOpen,
			Visible:    consts.NodeAccessPermOpen,
		},
	}
	if err := ValidateNavPermissionEdit(invalid, consts.LicenseEditionEnterprise); err == nil {
		t.Fatal("expected error for invalid permission value")
	}

	if err := ValidateNavPermissionEdit(&v1.NavPermissionEditReq{
		KbId:        "kb-1",
		NavId:       "nav-1",
		Permissions: openPerms,
	}, consts.LicenseEditionFree); err != nil {
		t.Fatalf("expected open permissions allowed on free edition, got %v", err)
	}

	if err := ValidateNavPermissionEdit(&v1.NavPermissionEditReq{
		KbId:        "kb-1",
		NavId:       "nav-1",
		Permissions: partialPerms,
	}, consts.LicenseEditionFree); !errors.Is(err, domain.ErrPermissionDenied) {
		t.Fatalf("expected ErrPermissionDenied for partial on free edition, got %v", err)
	}

	if err := ValidateNavPermissionEdit(&v1.NavPermissionEditReq{
		KbId:             "kb-1",
		NavId:            "nav-1",
		Permissions:      openPerms,
		AnswerableGroups: &groups,
	}, consts.LicenseEditionProfession); !errors.Is(err, domain.ErrPermissionDenied) {
		t.Fatalf("expected ErrPermissionDenied when groups supplied on pro edition, got %v", err)
	}

	if err := ValidateNavPermissionEdit(&v1.NavPermissionEditReq{
		KbId:             "kb-1",
		NavId:            "nav-1",
		Permissions:      partialPerms,
		AnswerableGroups: &groups,
	}, consts.LicenseEditionBusiness); err != nil {
		t.Fatalf("expected partial with groups allowed on business edition, got %v", err)
	}

	if err := ValidateNavPermissionEdit(&v1.NavPermissionEditReq{
		KbId:             "kb-1",
		NavId:            "nav-1",
		Permissions:      partialPerms,
		AnswerableGroups: &groups,
	}, consts.LicenseEditionEnterprise); err != nil {
		t.Fatalf("expected partial with groups allowed on enterprise edition, got %v", err)
	}
}

func TestBuildNavPermissionGroupUpdates(t *testing.T) {
	answerableGroups := []int{3, 5}
	req := &v1.NavPermissionEditReq{
		KbId:  "kb-1",
		NavId: "nav-1",
		Permissions: &domain.NodePermissions{
			Answerable: consts.NodeAccessPermPartial,
			Visitable:  consts.NodeAccessPermPartial,
			Visible:    consts.NodeAccessPermOpen,
		},
		AnswerableGroups: &answerableGroups,
		VisibleGroups:    &[]int{9},
	}

	if got := buildNavPermissionGroupUpdates(req, consts.LicenseEditionFree); got != nil {
		t.Fatalf("expected nil updates for free edition, got %#v", got)
	}

	got := buildNavPermissionGroupUpdates(req, consts.LicenseEditionBusiness)
	want := map[consts.NodePermName][]int{
		consts.NodePermNameAnswerable: {3, 5},
		consts.NodePermNameVisitable:  {},
		consts.NodePermNameVisible:    {},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("group updates mismatch: got %#v, want %#v", got, want)
	}
}
