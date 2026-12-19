package v1

import (
	"testing"

	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
)

func TestValidateResetPasswordActor(t *testing.T) {
	cases := []struct {
		name       string
		actor      *domain.User
		targetID   string
		wantTarget bool
		wantErr    bool
	}{
		{
			name:       "admin cannot reset own password",
			actor:      &domain.User{ID: "u-admin", Account: "admin", Role: consts.UserRoleAdmin},
			targetID:   "u-admin",
			wantTarget: false,
			wantErr:    true,
		},
		{
			name:       "admin can reset other user password",
			actor:      &domain.User{ID: "u-admin", Account: "admin", Role: consts.UserRoleAdmin},
			targetID:   "u-other",
			wantTarget: false,
			wantErr:    false,
		},
		{
			name:       "regular admin can reset own password",
			actor:      &domain.User{ID: "u-user", Account: "editor", Role: consts.UserRoleUser},
			targetID:   "u-user",
			wantTarget: false,
			wantErr:    false,
		},
		{
			name:       "regular admin cannot reset other user password",
			actor:      &domain.User{ID: "u-user", Account: "editor", Role: consts.UserRoleUser},
			targetID:   "u-other",
			wantTarget: false,
			wantErr:    true,
		},
		{
			name:       "non-default super admin requires target role check",
			actor:      &domain.User{ID: "u-super", Account: "ops", Role: consts.UserRoleAdmin},
			targetID:   "u-other",
			wantTarget: true,
			wantErr:    false,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			gotTarget, gotErr := validateResetPasswordActor(tc.actor, tc.targetID)
			if gotTarget != tc.wantTarget {
				t.Fatalf("needTarget = %v, want %v", gotTarget, tc.wantTarget)
			}
			if (gotErr != "") != tc.wantErr {
				t.Fatalf("errMsg = %q, wantErr = %v", gotErr, tc.wantErr)
			}
		})
	}
}
