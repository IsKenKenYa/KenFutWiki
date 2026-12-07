package domain

import "testing"

func TestThemeAndStyleValidate(t *testing.T) {
	validCases := []ThemeAndStyle{
		{},
		{
			DocWidth:           "normal",
			BlogListStyle:      "cards",
			BlogDetailStyle:    "clean",
			DocStyle:           "classic",
			ContentDistinction: "balanced",
		},
		{
			BlogListStyle:      "editorial",
			BlogDetailStyle:    "with_toc",
			DocStyle:           "modern",
			ContentDistinction: "unified",
		},
		{
			BlogListStyle:      "list",
			BlogDetailStyle:    "hero",
			DocStyle:           "modern",
			ContentDistinction: "strong",
		},
		{
			BlogListStyle:   "masonry",
			BlogDetailStyle: "magazine",
		},
		{
			BlogDetailStyle: "narrow",
		},
	}

	for _, tc := range validCases {
		if err := tc.Validate(); err != nil {
			t.Fatalf("expected valid ThemeAndStyle %+v, got error: %v", tc, err)
		}
	}

	invalidCases := []ThemeAndStyle{
		{BlogListStyle: "unknown"},
		{BlogDetailStyle: "sidebar"},
		{DocStyle: "minimal"},
		{ContentDistinction: "none"},
	}

	for _, tc := range invalidCases {
		if err := tc.Validate(); err == nil {
			t.Fatalf("expected error for invalid ThemeAndStyle %+v, got nil", tc)
		}
	}
}
